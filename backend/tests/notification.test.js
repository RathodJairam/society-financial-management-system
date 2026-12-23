import assert from 'node:assert/strict';
import test from 'node:test';
import { createInternalNotification } from '../src/services/notification.service.js';
import {
  validateCreateAnnouncement,
  validateNotificationIdParam,
  validatePaginationQuery,
} from '../src/validators/notification.validator.js';

test('createInternalNotification requires recipientUserId or recipientEmail', async () => {
  await assert.rejects(
    () => createInternalNotification({ type: 'TEST', title: 'Hi', message: 'Body' }),
    (err) => err.statusCode === 400
  );
});

test('validators reject invalid notification ID, pagination, and announcement fields', async () => {
  const run = (fn, req) => new Promise((resolve) => fn(req, {}, (err) => resolve(err)));

  const badId = await run(validateNotificationIdParam, { params: { id: 'abc' } });
  assert.equal(badId.statusCode, 400);

  const badLimit = await run(validatePaginationQuery, { query: { limit: '250' } });
  assert.equal(badLimit.statusCode, 400);

  const badTitle = await run(validateCreateAnnouncement, { body: { title: '', message: 'Hello', targetRole: 'ALL' } });
  assert.equal(badTitle.statusCode, 400);

  const badRole = await run(validateCreateAnnouncement, { body: { title: 'Notice', message: 'Hello', targetRole: 'SUPERADMIN' } });
  assert.equal(badRole.statusCode, 400);

  const okAnn = await run(validateCreateAnnouncement, { body: { title: 'Water Maintenance', message: '10 AM - 12 PM', targetRole: 'resident' } });
  assert.equal(okAnn, undefined);
});

import {
  getIstDateParts,
  runScheduledMaintenanceReminders,
} from '../src/services/notification.service.js';
import { validateDispatchReminders } from '../src/validators/notification.validator.js';

test('getIstDateParts converts UTC timestamp to Asia/Kolkata calendar parts', () => {
  // 2026-04-09T20:00:00Z is 2026-04-10 01:30 IST
  const ist = getIstDateParts(new Date('2026-04-09T20:00:00.000Z'));
  assert.equal(ist.dateStr, '2026-04-10');
  assert.equal(ist.day, 10);
  assert.equal(ist.month, 4);
  assert.equal(ist.year, 2026);
});

test('runScheduledMaintenanceReminders skips before 5th, sends pre-due 5th-10th, and overdue 11th+', async () => {
  const before5 = await runScheduledMaintenanceReminders(new Date('2026-04-04T09:00:00+05:30'), {
    findDuesForReminders: async () => { throw new Error('Should not query before 5th'); },
  });
  assert.equal(before5.mode, 'NO_REMINDERS_BEFORE_5TH');

  let capturedRows = [];
  const preDue = await runScheduledMaintenanceReminders(new Date('2026-04-07T09:00:00+05:30'), {
    findDuesForReminders: async () => [
      {
        due_id: 11,
        family_id: 1,
        user_id: 4,
        wing: 'A',
        flat_number: '101',
        billing_year: 2026,
        billing_month: 4,
        outstanding_amount: 2500,
        late_fee: 0,
        due_date: '2026-04-10',
      },
    ],
    insertNotificationsBulk: async (rows) => { capturedRows = rows; return rows.length; },
  });
  assert.equal(preDue.mode, 'PRE_DUE_REMINDER_5_TO_10');
  assert.equal(preDue.notificationsCreated, 1);
  assert.equal(capturedRows[0].idempotencyKey, 'maint-due:11:2026-04-07');

  const overdue = await runScheduledMaintenanceReminders(new Date('2026-04-12T09:00:00+05:30'), {
    findDuesForReminders: async () => [
      {
        due_id: 11,
        family_id: 1,
        user_id: 4,
        wing: 'A',
        flat_number: '101',
        billing_year: 2026,
        billing_month: 4,
        outstanding_amount: 2600,
        late_fee: 100,
        due_date: '2026-04-10',
      },
    ],
    insertNotificationsBulk: async (rows) => { capturedRows = rows; return rows.length; },
  });
  assert.equal(overdue.mode, 'OVERDUE_NOTICE_11_PLUS');
  assert.equal(capturedRows[0].idempotencyKey, 'maint-overdue:11');
  assert.match(capturedRows[0].message, /100\.00/);
});

test('validateDispatchReminders rejects invalid referenceDate', async () => {
  const run = (req) => new Promise((resolve) => validateDispatchReminders(req, {}, (err) => resolve(err)));
  const bad = await run({ body: { referenceDate: '10-04-2026' } });
  assert.equal(bad.statusCode, 400);
  const ok = await run({ body: { referenceDate: '2026-04-10' } });
  assert.equal(ok, undefined);
});
