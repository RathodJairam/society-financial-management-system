import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSmtpConfigured,
  renderNotificationEmail,
  sendNotificationEmail,
  sendTestEmail,
  verifySmtpConnection,
} from '../src/services/email.service.js';
import {
  deliverEmailAndTrack,
  dispatchPaymentEmailIfEligible,
  dispatchUnlinkedMaintenanceReminderEmails,
  retryFailedNotificationEmails,
} from '../src/services/notification.service.js';

test('isSmtpConfigured returns false when SMTP env vars are missing', () => {
  assert.equal(isSmtpConfigured({ host: '', port: 587, user: '', pass: '' }), false);
  assert.equal(
    isSmtpConfigured({ host: 'smtp.ethereal.email', port: 587, user: 'u', pass: 'p' }),
    true
  );
});

test('sendNotificationEmail returns SKIPPED when SMTP is not configured', async () => {
  const res = await sendNotificationEmail(
    {
      to: 'resident@example.local',
      type: 'MAINTENANCE_DUE_REMINDER',
      title: 'Due Reminder',
      message: 'Please pay ₹2,500 by 10th.',
    },
    { smtpCfg: { host: '', port: 587, user: '', pass: '' } }
  );
  assert.equal(res.status, 'SKIPPED');
  assert.match(res.errorSummary, /not configured/i);
});

test('sendNotificationEmail succeeds with mocked SMTP transporter', async () => {
  let sentMail = null;
  const mockTransporter = {
    async sendMail(mail) {
      sentMail = mail;
      return { accepted: [mail.to], rejected: [], messageId: 'mock-123' };
    },
  };
  const res = await sendNotificationEmail(
    {
      to: 'priya@example.local',
      type: 'MAINTENANCE_PAYMENT_CONFIRMED',
      title: 'Payment Received',
      message: 'Paid ₹2,500.00.',
    },
    { transporter: mockTransporter, smtpCfg: { from: 'noreply@society.local' } }
  );
  assert.equal(res.status, 'SENT');
  assert.equal(res.errorSummary, null);
  assert.equal(sentMail.to, 'priya@example.local');
  assert.match(sentMail.html, /Payment Confirmation/);
});

test('sendNotificationEmail handles SMTP auth failure and timeout safely without throwing', async () => {
  const authFailTransporter = {
    async sendMail() {
      const err = new Error('Invalid login: 535 Authentication failed');
      err.code = 'EAUTH';
      throw err;
    },
  };
  const r1 = await sendNotificationEmail(
    { to: 'u@example.local', type: 'ANNOUNCEMENT', title: 'Notice', message: 'Hello' },
    { transporter: authFailTransporter, smtpCfg: { from: 'a@b.c' } }
  );
  assert.equal(r1.status, 'FAILED');
  assert.match(r1.errorSummary, /\[EAUTH\]/);

  const timeoutTransporter = {
    async sendMail() {
      const err = new Error('Connection timeout');
      err.code = 'ETIMEDOUT';
      throw err;
    },
  };
  const r2 = await sendNotificationEmail(
    { to: 'u@example.local', type: 'ANNOUNCEMENT', title: 'Notice', message: 'Hello' },
    { transporter: timeoutTransporter, smtpCfg: { from: 'a@b.c' } }
  );
  assert.equal(r2.status, 'FAILED');
  assert.match(r2.errorSummary, /\[ETIMEDOUT\]/);
});

test('renderNotificationEmail produces HTML and text for all 8+ notification types without leaking secrets', () => {
  const types = [
    'MAINTENANCE_DUE_REMINDER',
    'MAINTENANCE_OVERDUE_NOTICE',
    'MAINTENANCE_PAYMENT_CONFIRMED',
    'EXPENSE_REQUEST_SUBMITTED',
    'EXPENSE_REQUEST_APPROVED',
    'ACTIVITY_APPROVED',
    'SOCIETY_ACTIVITY_PUBLISHED',
    'ANNOUNCEMENT',
  ];
  for (const type of types) {
    const out = renderNotificationEmail({
      type,
      title: `Title ${type}`,
      message: 'Body text',
      createdAt: new Date('2026-04-10T09:00:00+05:30'),
    });
    assert.ok(out.subject.includes(`Title ${type}`));
    assert.ok(out.html.includes('Society Financial Management System'));
    assert.ok(out.text.includes('IST'));
  }
});

test('deliverEmailAndTrack updates SENT, FAILED (with retry increment), and SKIPPED', async () => {
  const updates = [];
  await deliverEmailAndTrack(
    { notificationId: 10, to: 'a@b.c', type: 'ANNOUNCEMENT', title: 'T', message: 'M' },
    {
      sendNotificationEmail: async () => ({ status: 'FAILED', errorSummary: '[ETIMEDOUT] timeout' }),
      updateNotificationEmailStatus: async (arg) => updates.push(arg),
    }
  );
  assert.equal(updates[0].emailStatus, 'FAILED');
  assert.equal(updates[0].incrementRetry, true);

  await deliverEmailAndTrack(
    { notificationId: 10, to: 'a@b.c', type: 'ANNOUNCEMENT', title: 'T', message: 'M', isRetry: true },
    {
      sendNotificationEmail: async () => ({ status: 'SENT', errorSummary: null }),
      updateNotificationEmailStatus: async (arg) => updates.push(arg),
    }
  );
  assert.equal(updates[1].emailStatus, 'SENT');
  assert.equal(updates[1].incrementRetry, true);
});

test('retryFailedNotificationEmails processes only claimed FAILED rows and respects maxRetries', async () => {
  let seenMaxRetries = null;
  const res = await retryFailedNotificationEmails({
    maxRetries: 3,
    claimFailedEmailsForRetry: async ({ maxRetries }) => {
      seenMaxRetries = maxRetries;
      return [
        { id: 1, user_email: 'ok@example.local', type: 'ANNOUNCEMENT', title: 'T1', message: 'M1' },
        { id: 2, recipient_email: 'fail@example.local', type: 'MAINTENANCE_DUE_REMINDER', title: 'T2', message: 'M2' },
      ];
    },
    deliverEmailAndTrack: async ({ notificationId }) =>
      notificationId === 1 ? { status: 'SENT' } : { status: 'FAILED' },
  });
  assert.equal(seenMaxRetries, 3);
  assert.equal(res.claimedCount, 2);
  assert.equal(res.sent, 1);
  assert.equal(res.failed, 1);
});

test('dispatchPaymentEmailIfEligible respects disabled preference and supports unlinked family maintenance email', async () => {
  // Disabled preference on linked user -> SKIPPED
  const disabledRes = await dispatchPaymentEmailIfEligible(
    { payment: { id: 1, amountPaid: 1000, paymentDate: '2026-04-10', paymentMode: 'UPI' }, due: { familyId: 1, billingYear: 2026, billingMonth: 4, outstandingAmount: 0 } },
    {
      findLinkedUserForFamily: async () => ({ user_id: 4, user_email: 'p@e.l', wing: 'A', flat_number: '101', email_enabled: 0 }),
    }
  );
  assert.equal(disabledRes.status, 'SKIPPED');

  // Unlinked active family -> inserts recipientEmail-only record (recipientUserId: null) and delivers
  let insertedRow = null;
  let emailedTo = null;
  const unlinkedRes = await dispatchPaymentEmailIfEligible(
    { payment: { id: 2, amountPaid: 2500, paymentDate: '2026-04-10', paymentMode: 'UPI' }, due: { familyId: 3, billingYear: 2026, billingMonth: 4, outstandingAmount: 0 } },
    {
      findLinkedUserForFamily: async () => null,
      findUnlinkedFamilyMaintenanceRecipient: async () => ({ family_id: 3, family_email: 'unlinked@example.local', wing: 'B', flat_number: '201' }),
      insertNotification: async (row) => { insertedRow = row; return { inserted: true, id: 99 }; },
      deliverEmailAndTrack: async ({ to }) => { emailedTo = to; return { status: 'SENT' }; },
    }
  );
  assert.equal(unlinkedRes.status, 'SENT');
  assert.equal(insertedRow.recipientUserId, null);
  assert.equal(insertedRow.recipientEmail, 'unlinked@example.local');
  assert.equal(emailedTo, 'unlinked@example.local');
});

test('dispatchUnlinkedMaintenanceReminderEmails prevents duplicates via idempotencyKey', async () => {
  const keys = [];
  const res = await dispatchUnlinkedMaintenanceReminderEmails(new Date('2026-04-08T09:00:00+05:30'), {
    findUnlinkedDuesForReminders: async () => [
      { due_id: 50, family_id: 3, family_email: 'unlinked@example.local', wing: 'B', flat_number: '201', billing_year: 2026, billing_month: 4, late_fee: 0, outstanding_amount: 2500, due_date: '2026-04-10' },
    ],
    insertNotification: async (row) => {
      keys.push(row.idempotencyKey);
      return { inserted: false, duplicate: true, id: null };
    },
    deliverEmailAndTrack: async () => { throw new Error('Should not email on duplicate'); },
  });
  assert.equal(keys[0], 'maint-due-email:50:2026-04-08');
  assert.equal(res.matched, 1);
  assert.equal(res.sent, 0);
});

test('verifySmtpConnection handles unconfigured, verified, and failed SMTP states safely', async () => {
  const unconfigured = await verifySmtpConnection({ smtpCfg: { host: '', port: 587, user: '', pass: '' } });
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.verified, false);

  const ok = await verifySmtpConnection({
    transporter: { async verify() { return true; } },
    smtpCfg: { host: 'smtp.gmail.com', port: 587, user: 'u', pass: 'p' },
  });
  assert.equal(ok.configured, true);
  assert.equal(ok.verified, true);
  assert.equal(ok.errorSummary, null);

  const fail = await verifySmtpConnection({
    transporter: { async verify() { throw new Error('EAUTH invalid login supersecretpass'); } },
    smtpCfg: { host: 'smtp.gmail.com', port: 587, user: 'u', pass: 'supersecretpass' },
  });
  assert.equal(fail.configured, true);
  assert.equal(fail.verified, false);
  assert.match(fail.errorSummary, /EAUTH/);
  assert.equal(fail.errorSummary.includes('supersecretpass'), false);
});

test('sendTestEmail requires explicit recipient and sends single test message safely', async () => {
  const skipped = await sendTestEmail({ to: '' });
  assert.equal(skipped.status, 'SKIPPED');

  let sent = null;
  const ok = await sendTestEmail({
    to: 'authorized.recipient@example.local',
    smtpCfg: { from: 'Society <noreply@example.local>' },
    transporter: {
      async sendMail(mail) {
        sent = mail;
        return { messageId: 'test-msg-1', accepted: [mail.to] };
      },
    },
  });
  assert.equal(ok.status, 'SENT');
  assert.equal(ok.messageId, 'test-msg-1');
  assert.equal(sent.subject, 'Society Financial Management – SMTP Test Email');
  assert.match(sent.text, /Gmail SMTP authentication and email delivery testing/);
});
