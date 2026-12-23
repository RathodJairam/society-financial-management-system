import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMyNotificationPreferences,
  getNotificationDeliveryStatus,
  sendAdminTestNotification,
  updateMyNotificationPreferences,
} from '../src/services/notification.service.js';
import {
  validatePaginationQuery,
  validateUpdatePreferences,
} from '../src/validators/notification.validator.js';

function runValidator(mw, req) {
  return new Promise((resolve) => mw(req, {}, (err) => resolve(err || null)));
}

test('validatePaginationQuery validates category filter values', async () => {
  const ok = await runValidator(validatePaginationQuery, { query: { page: '1', limit: '10', category: 'maintenance' } });
  assert.equal(ok, null);

  const bad = await runValidator(validatePaginationQuery, { query: { category: 'UNKNOWN_CAT' } });
  assert.ok(bad);
  assert.equal(bad.statusCode, 400);
});

test('validateUpdatePreferences requires boolean fields and at least one key', async () => {
  const emptyErr = await runValidator(validateUpdatePreferences, { body: {} });
  assert.equal(emptyErr.statusCode, 400);

  const typeErr = await runValidator(validateUpdatePreferences, { body: { emailEnabled: 'yes' } });
  assert.equal(typeErr.statusCode, 400);

  const valid = await runValidator(validateUpdatePreferences, {
    body: { inAppEnabled: true, emailEnabled: false, maintenanceReminders: true },
  });
  assert.equal(valid, null);
});

test('getMyNotificationPreferences and updateMyNotificationPreferences merge and audit changes', async () => {
  let savedPayload = null;
  let audited = null;

  const current = await getMyNotificationPreferences(4, {
    getUserNotificationPreferences: async (uid) => ({
      userId: uid,
      inAppEnabled: true,
      emailEnabled: true,
      maintenanceReminders: true,
      updatedAt: null,
    }),
  });
  assert.equal(current.userId, 4);
  assert.equal(current.inAppEnabled, true);

  const updated = await updateMyNotificationPreferences(
    { userId: 4, emailEnabled: false, ipAddress: '127.0.0.1' },
    {
      getUserNotificationPreferences: async () => current,
      upsertUserNotificationPreferences: async (p) => {
        savedPayload = p;
        return p;
      },
      createAuditLog: async (a) => {
        audited = a;
      },
    }
  );

  assert.equal(savedPayload.inAppEnabled, true);
  assert.equal(savedPayload.emailEnabled, false);
  assert.equal(updated.emailEnabled, false);
  assert.equal(audited.action, 'UPDATE_NOTIFICATION_PREFERENCES');
});

test('getNotificationDeliveryStatus and sendAdminTestNotification work safely', async () => {
  const summary = await getNotificationDeliveryStatus({
    getEmailDeliveryStatusSummary: async () => ({
      NOT_REQUIRED: 15,
      PENDING: 1,
      SENT: 5,
      FAILED: 0,
      SKIPPED: 2,
      total: 23,
    }),
  });
  assert.equal(summary.total, 23);
  assert.equal(summary.SENT, 5);

  const testRes = await sendAdminTestNotification(
    { userId: 1, ipAddress: '127.0.0.1' },
    {
      insertNotification: async () => ({ inserted: true, id: 999 }),
      createAuditLog: async () => {},
    }
  );
  assert.equal(testRes.notificationId, 999);
  assert.equal(testRes.type, 'SYSTEM_ALERT');
});
