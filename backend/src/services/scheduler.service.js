import cron from 'node-cron';
import { config } from '../config/env.js';
import {
  dispatchUnlinkedMaintenanceReminderEmails,
  getIstDateParts,
  retryFailedNotificationEmails,
  runScheduledMaintenanceReminders,
} from './notification.service.js';

let maintenanceCronTask = null;
let emailRetryCronTask = null;
let startupTimer = null;

/**
 * Starts:
 * 1. Daily 09:00 IST (Asia/Kolkata) maintenance reminder scheduler + startup catch-up.
 * 2. Periodic failed-email retry job (EMAIL_RETRY_INTERVAL_MINUTES).
 *
 * Note: Single-process node-cron runs only while this Node.js process is active.
 */
export function startSchedulers() {
  if (!maintenanceCronTask) {
    maintenanceCronTask = cron.schedule(
      '0 9 * * *',
      async () => {
        try {
          const res = await runScheduledMaintenanceReminders(new Date());
          const unlinkedRes = await dispatchUnlinkedMaintenanceReminderEmails(new Date());
          console.log(
            `[Scheduler] Daily maintenance check (${res.istDate}): mode=${res.mode}, matched=${res.duesMatched}, created=${res.notificationsCreated}, unlinkedEmails=${unlinkedRes.sent}/${unlinkedRes.matched}`
          );
        } catch (err) {
          console.error('[Scheduler] Daily maintenance reminder error:', err.message);
        }
      },
      { timezone: 'Asia/Kolkata' }
    );
  }

  if (!emailRetryCronTask) {
    const intervalMins = Math.min(59, Math.max(1, config.smtp.retryIntervalMinutes));
    emailRetryCronTask = cron.schedule(
      `*/${intervalMins} * * * *`,
      async () => {
        try {
          const res = await retryFailedNotificationEmails();
          if (res.claimedCount > 0) {
            console.log(
              `[Scheduler] Email retry run: claimed=${res.claimedCount}, sent=${res.sent}, failed=${res.failed}, skipped=${res.skipped}`
            );
          }
        } catch (err) {
          console.error('[Scheduler] Email retry error:', err.message);
        }
      },
      { timezone: 'Asia/Kolkata' }
    );
  }

  if (!startupTimer) {
    startupTimer = setTimeout(async () => {
      try {
        const ist = getIstDateParts(new Date());
        if (ist.hour >= 9 && ist.day >= 5) {
          const res = await runScheduledMaintenanceReminders(new Date());
          const unlinkedRes = await dispatchUnlinkedMaintenanceReminderEmails(new Date());
          console.log(
            `[Scheduler] Startup catch-up (${res.istDate}): mode=${res.mode}, matched=${res.duesMatched}, created=${res.notificationsCreated}, unlinkedEmails=${unlinkedRes.sent}/${unlinkedRes.matched}`
          );
        }
      } catch (err) {
        console.error('[Scheduler] Startup catch-up error:', err.message);
      }
    }, 3000);
    startupTimer.unref();
  }

  console.log('[Scheduler] Maintenance reminders (09:00 IST) and email retry scheduler started.');
}

export function stopSchedulers() {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (maintenanceCronTask) {
    maintenanceCronTask.stop();
    maintenanceCronTask = null;
  }
  if (emailRetryCronTask) {
    emailRetryCronTask.stop();
    emailRetryCronTask = null;
  }
}
