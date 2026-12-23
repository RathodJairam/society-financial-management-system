# Phase 9.3 – Scheduler, Reminder & Duplicate-Prevention Report

## 1. Automated Scheduling (`backend/src/services/scheduler.service.js`)
- **Daily Maintenance Reminders:** `node-cron` scheduled at `0 9 * * *` (`Asia/Kolkata`, 09:00 IST) plus an idempotent startup catch-up when `hour >= 9` and `day >= 5`.
- **Failed Email Retry Job:** Runs every `EMAIL_RETRY_INTERVAL_MINUTES` (default `15`) using atomic `FOR UPDATE SKIP LOCKED` claiming on `FAILED` rows with `retry_count < EMAIL_MAX_RETRIES`.

## 2. Duplicate-Prevention Strategy
- Unique database constraint on `notifications.idempotency_key` (`ER_DUP_ENTRY` / `INSERT IGNORE`):
  - Pre-due reminders (Days 5–10): `maint-due:{due_id}:{YYYY-MM-DD}`
  - Overdue reminders (Day 11+, includes actual DB `₹100` `late_fee`): `maint-overdue:{due_id}`
  - Payment confirmations: `maint-payment:{payment_id}`
  - Expense & activity events: `expense-submitted:{id}:{user_id}`, `activity-event:{id}:{status}:{user_id}`
- Fully paid dues (`outstanding_amount <= 0` / `PAID`) are excluded by `findDuesForReminders`.
- Notification or SMTP failures never roll back financial transactions.
