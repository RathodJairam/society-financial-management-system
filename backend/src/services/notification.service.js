import pool from '../config/db.js';
import { config } from '../config/env.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  claimFailedEmailsForRetry,
  countUserUnreadNotifications,
  findActiveUsersByRoles,
  findActiveUsersForTargetRole,
  findDuesForReminders,
  findEligibleUserForInApp,
  findLinkedUserForFamily,
  findUnlinkedDuesForReminders,
  findUnlinkedFamilyMaintenanceRecipient,
  getEmailDeliveryStatusSummary,
  getUserNotificationPreferences,
  insertAnnouncement,
  insertNotification,
  insertNotificationsBulk,
  listActiveAnnouncementsForRole,
  listUserNotifications,
  markAllUserNotificationsAsRead,
  markNotificationAsReadById,
  updateNotificationEmailStatus,
  upsertUserNotificationPreferences,
} from '../models/notification.model.js';
import { sendNotificationEmail } from './email.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/roles.js';

function mapNotification(row) {
  return {
    id: Number(row.id),
    type: row.type,
    title: row.title,
    message: row.message,
    entityType: row.entity_type || null,
    entityId: row.entity_id !== null ? Number(row.entity_id) : null,
    isRead: Boolean(row.is_read),
    readAt: row.read_at || null,
    createdAt: row.created_at,
  };
}

/**
 * Internal helper for backend services to create a notification safely with idempotency.
 */
export async function createInternalNotification(payload, connection = pool) {
  if (!payload.recipientUserId && !payload.recipientEmail) {
    throw new ApiError(400, 'Notification requires recipientUserId or recipientEmail');
  }
  return insertNotification(payload, connection);
}

export async function getMyNotifications({
  userId,
  page = 1,
  limit = 20,
  unreadOnly = false,
  category = 'ALL',
}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;

  const [{ rows, total }, unreadCount] = await Promise.all([
    listUserNotifications({ userId, limit: safeLimit, offset, unreadOnly, category }),
    countUserUnreadNotifications(userId),
  ]);

  return {
    notifications: rows.map(mapNotification),
    unreadCount,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 0,
    },
  };
}

export async function getMyUnreadCount(userId) {
  const unreadCount = await countUserUnreadNotifications(userId);
  return { unreadCount };
}

export async function markMyNotificationRead({ notificationId, userId }) {
  const updated = await markNotificationAsReadById({ notificationId, userId });
  if (!updated) {
    throw new ApiError(404, 'Notification not found');
  }
  return mapNotification(updated);
}

export async function markAllMyNotificationsRead(userId) {
  const updatedCount = await markAllUserNotificationsAsRead(userId);
  return { updatedCount };
}

/**
 * Publishes an announcement and creates in-app notifications for eligible linked users transactionally.
 */
export async function publishAnnouncement({
  title,
  message,
  targetRole = 'ALL',
  actor,
  ipAddress = null,
}) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const announcementId = await insertAnnouncement(
      {
        title: title.trim(),
        message: message.trim(),
        targetRole,
        createdBy: actor.id,
      },
      connection
    );

    const eligibleUsers = await findActiveUsersForTargetRole(targetRole, connection);
    const notifRows = eligibleUsers
      .filter((u) => Boolean(u.in_app_enabled ?? 1))
      .map((u) => ({
        recipientUserId: u.id,
        type: 'ANNOUNCEMENT',
        title: title.trim(),
        message: message.trim(),
        entityType: 'announcements',
        entityId: announcementId,
        idempotencyKey: `announcement:${announcementId}:user:${u.id}`,
        emailStatus: u.email_enabled ? 'PENDING' : 'NOT_REQUIRED',
      }));

    const notificationsCreated = await insertNotificationsBulk(notifRows, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'CREATE_ANNOUNCEMENT',
        entityType: 'announcements',
        entityId: announcementId,
        oldValues: null,
        newValues: { title: title.trim(), targetRole, notificationsCreated },
        ipAddress,
      },
      connection
    );

    await connection.commit();

    // Non-blocking email dispatch for announcement recipients who have email_enabled = 1
    setImmediate(() => {
      for (const u of eligibleUsers) {
        if (u.email_enabled && u.email) {
          sendNotificationEmail({
            to: u.email,
            type: 'ANNOUNCEMENT',
            title: title.trim(),
            message: message.trim(),
          }).catch(() => {});
        }
      }
    });

    return {
      id: announcementId,
      title: title.trim(),
      message: message.trim(),
      targetRole,
      notificationsCreated,
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

export async function getAnnouncementsForUser({ userRole, page = 1, limit = 20 }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;

  const { rows, total } = await listActiveAnnouncementsForRole({
    userRole,
    limit: safeLimit,
    offset,
  });

  return {
    announcements: rows.map((r) => ({
      id: Number(r.id),
      title: r.title,
      message: r.message,
      targetRole: r.target_role,
      createdByName: r.created_by_name,
      createdAt: r.created_at,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 0,
    },
  };
}

/**
 * Extracts calendar parts in Asia/Kolkata (IST).
 */
export function getIstDateParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour);
  return {
    year,
    month,
    day,
    hour,
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

function formatInr(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * 1. Maintenance payment confirmation (called only after payment commit).
 */
export async function notifyMaintenancePaymentConfirmed({ payment, due }) {
  try {
    const linked = await findLinkedUserForFamily(due.familyId);
    if (!linked || !linked.in_app_enabled) return { sent: false, reason: 'unlinked_or_disabled' };

    const flatLabel = `${linked.wing}-${linked.flat_number}`;
    const periodLabel = `${due.billingYear}-${String(due.billingMonth).padStart(2, '0')}`;
    const payDateStr = String(payment.paymentDate).slice(0, 10);

    await insertNotification({
      recipientUserId: linked.user_id,
      familyId: due.familyId,
      type: 'MAINTENANCE_PAYMENT_CONFIRMED',
      title: `Maintenance Payment Received (${flatLabel})`,
      message: `Payment of ${formatInr(payment.amountPaid)} for ${periodLabel} was recorded on ${payDateStr} (${payment.paymentMode}). Remaining balance: ${formatInr(due.outstandingAmount)}.`,
      entityType: 'maintenance_payments',
      entityId: payment.id,
      idempotencyKey: `payment-confirmation:${payment.id}`,
      emailStatus: linked.email_enabled ? 'PENDING' : 'NOT_REQUIRED',
    });
    if (linked.email_enabled && linked.user_email) {
      scheduleEmailAsync({
        notificationId: null,
        to: linked.user_email,
        type: 'MAINTENANCE_PAYMENT_CONFIRMED',
        title: `Maintenance Payment Received (${flatLabel})`,
        message: `Payment of ${formatInr(payment.amountPaid)} for ${periodLabel} was recorded on ${payDateStr} (${payment.paymentMode}). Remaining balance: ${formatInr(due.outstandingAmount)}.`,
      });
    }
    return { sent: true };
  } catch (err) {
    console.error('[Notification] Payment confirmation dispatch failed:', err.message);
    return { sent: false };
  }
}

/**
 * 2a. Expense request submitted -> notify ADMIN & COMMITTEE_MEMBER (excluding Maker).
 */
export async function notifyExpenseRequestSubmitted(request) {
  try {
    const recipients = await findActiveUsersByRoles(
      [ROLES.ADMIN, ROLES.COMMITTEE_MEMBER],
      { excludeUserId: request.requestedBy }
    );
    if (!recipients.length) return { count: 0 };

    const rows = recipients.map((u) => ({
      recipientUserId: u.id,
      type: 'EXPENSE_REQUEST_SUBMITTED',
      title: `New Expense Request: ${request.requestNumber}`,
      message: `"${request.title}" (${request.categoryName || 'Expense'}) for ${formatInr(request.amount)} has been submitted for approval.`,
      entityType: 'expense_requests',
      entityId: request.id,
      idempotencyKey: `expense-submitted:${request.id}:${u.id}`,
    }));
    const count = await insertNotificationsBulk(rows);
    return { count };
  } catch (err) {
    console.error('[Notification] Expense submission dispatch failed:', err.message);
    return { count: 0 };
  }
}

/**
 * 2b. Expense request approved/rejected -> notify Maker and TREASURERs (excluding actor).
 */
export async function notifyExpenseRequestDecision(request, decision, remarks, actorId) {
  try {
    const recipientIds = new Set();
    const maker = await findEligibleUserForInApp(request.requestedBy);
    if (maker && maker.in_app_enabled && maker.id !== actorId) {
      recipientIds.add(maker.id);
    }

    const treasurers = await findActiveUsersByRoles([ROLES.TREASURER], { excludeUserId: actorId });
    for (const t of treasurers) recipientIds.add(t.id);

    if (recipientIds.size === 0) return { count: 0 };

    const remarkText = remarks ? ` Remarks: ${String(remarks).trim()}` : '';
    const rows = Array.from(recipientIds).map((uid) => ({
      recipientUserId: uid,
      type: decision === 'APPROVED' ? 'EXPENSE_REQUEST_APPROVED' : 'EXPENSE_REQUEST_REJECTED',
      title: `Expense Request ${decision}: ${request.requestNumber}`,
      message: `"${request.title}" for ${formatInr(request.amount)} has been ${decision.toLowerCase()}.${remarkText}`,
      entityType: 'expense_requests',
      entityId: request.id,
      idempotencyKey: `expense-decision:${request.id}:${uid}`,
    }));
    const count = await insertNotificationsBulk(rows);
    return { count };
  } catch (err) {
    console.error('[Notification] Expense decision dispatch failed:', err.message);
    return { count: 0 };
  }
}

/**
 * 3a. Activity submitted -> notify ADMIN & COMMITTEE_MEMBER (excluding creator).
 */
export async function notifyActivitySubmitted(activity) {
  try {
    const recipients = await findActiveUsersByRoles(
      [ROLES.ADMIN, ROLES.COMMITTEE_MEMBER],
      { excludeUserId: activity.createdBy }
    );
    if (!recipients.length) return { count: 0 };

    const rows = recipients.map((u) => ({
      recipientUserId: u.id,
      type: 'ACTIVITY_SUBMITTED',
      title: `New Activity Pending Approval`,
      message: `"${activity.title}" scheduled on ${String(activity.activityDate).slice(0, 10)} has been submitted for review.`,
      entityType: 'activities',
      entityId: activity.id,
      idempotencyKey: `activity-event:${activity.id}:SUBMITTED:${u.id}`,
    }));
    const count = await insertNotificationsBulk(rows);
    return { count };
  } catch (err) {
    console.error('[Notification] Activity submission dispatch failed:', err.message);
    return { count: 0 };
  }
}

/**
 * 3b. Activity approved/rejected -> notify creator; if APPROVED, notify eligible RESIDENTs safely (no cost/remarks).
 */
export async function notifyActivityDecision(activity, decision, actorId) {
  try {
    let count = 0;
    const creator = await findEligibleUserForInApp(activity.createdBy);
    if (creator && creator.in_app_enabled && creator.id !== actorId) {
      const res = await insertNotification({
        recipientUserId: creator.id,
        type: decision === 'APPROVED' ? 'ACTIVITY_APPROVED' : 'ACTIVITY_REJECTED',
        title: `Activity ${decision}: ${activity.title}`,
        message: `Your activity "${activity.title}" (${String(activity.activityDate).slice(0, 10)}) was ${decision.toLowerCase()}.`,
        entityType: 'activities',
        entityId: activity.id,
        idempotencyKey: `activity-event:${activity.id}:${decision}:${creator.id}`,
      });
      if (res.inserted) count += 1;
    }

    if (decision === 'APPROVED') {
      const residents = await findActiveUsersByRoles([ROLES.RESIDENT]);
      if (residents.length > 0) {
        const descPart = activity.description ? ` — ${activity.description}` : '';
        const residentRows = residents.map((u) => ({
          recipientUserId: u.id,
          type: 'SOCIETY_ACTIVITY_PUBLISHED',
          title: `Upcoming Society Activity: ${activity.title}`,
          message: `"${activity.title}" is scheduled for ${String(activity.activityDate).slice(0, 10)}${descPart}.`,
          entityType: 'activities',
          entityId: activity.id,
          idempotencyKey: `activity-event:${activity.id}:RESIDENT_PUBLISHED:${u.id}`,
        }));
        count += await insertNotificationsBulk(residentRows);
      }
    }
    return { count };
  } catch (err) {
    console.error('[Notification] Activity decision dispatch failed:', err.message);
    return { count: 0 };
  }
}

/**
 * 4. Scheduled daily maintenance reminders (Asia/Kolkata):
 *    - 5th–10th: Pre-due reminders for PENDING/PARTIAL dues (maint-due:{dueId}:{YYYY-MM-DD})
 *    - 11th+:    Overdue reminders with actual DB late_fee (maint-overdue:{dueId})
 */
export async function runScheduledMaintenanceReminders(referenceDate = new Date(), deps = {}) {
  const ist = getIstDateParts(referenceDate);
  const fetchDues = deps.findDuesForReminders || findDuesForReminders;
  const bulkInsert = deps.insertNotificationsBulk || insertNotificationsBulk;

  if (ist.day < 5) {
    return {
      istDate: ist.dateStr,
      mode: 'NO_REMINDERS_BEFORE_5TH',
      duesMatched: 0,
      notificationsCreated: 0,
    };
  }

  if (ist.day <= 10) {
    const dues = await fetchDues({
      billingYear: ist.year,
      billingMonth: ist.month,
      statuses: ['PENDING', 'PARTIAL'],
    });
    const rows = dues.map((d) => ({
      recipientUserId: d.user_id,
      familyId: d.family_id,
      type: 'MAINTENANCE_DUE_REMINDER',
      title: `Maintenance Due Reminder (${d.wing}-${d.flat_number})`,
      message: `Your maintenance due of ${formatInr(d.outstanding_amount)} for ${d.billing_year}-${String(d.billing_month).padStart(2, '0')} is due on ${d.due_date}. Please pay on or before the 10th to avoid late fees.`,
      entityType: 'maintenance_dues',
      entityId: d.due_id,
      idempotencyKey: `maint-due:${d.due_id}:${ist.dateStr}`,
    }));
    const notificationsCreated = await bulkInsert(rows);
    return {
      istDate: ist.dateStr,
      mode: 'PRE_DUE_REMINDER_5_TO_10',
      duesMatched: dues.length,
      notificationsCreated,
    };
  }

  // 11th onwards: overdue reminder (once per due_id) using actual late_fee from DB
  const dues = await fetchDues({
    billingYear: ist.year,
    billingMonth: ist.month,
    statuses: ['PENDING', 'PARTIAL', 'OVERDUE'],
  });
  const rows = dues.map((d) => {
    const lateFeeNote =
      Number(d.late_fee) > 0
        ? `Includes recorded late fee of ${formatInr(d.late_fee)}.`
        : 'A ₹100.00 late fee applies on delayed payments after the 10th.';
    return {
      recipientUserId: d.user_id,
      familyId: d.family_id,
      type: 'MAINTENANCE_OVERDUE_NOTICE',
      title: `Overdue Maintenance Notice (${d.wing}-${d.flat_number})`,
      message: `Your maintenance of ${formatInr(d.outstanding_amount)} for ${d.billing_year}-${String(d.billing_month).padStart(2, '0')} (due ${d.due_date}) is overdue. ${lateFeeNote}`,
      entityType: 'maintenance_dues',
      entityId: d.due_id,
      idempotencyKey: `maint-overdue:${d.due_id}`,
    };
  });
  const notificationsCreated = await bulkInsert(rows);
  return {
    istDate: ist.dateStr,
    mode: 'OVERDUE_NOTICE_11_PLUS',
    duesMatched: dues.length,
    notificationsCreated,
  };
}

/**
 * Dispatches an email for a notification row and updates email_status/retry_count/sent_at/last_error.
 * Never throws so financial workflows remain non-blocking.
 */
export async function deliverEmailAndTrack(
  { notificationId, to, type, title, message, isRetry = false },
  deps = {}
) {
  const sendFn = deps.sendNotificationEmail || sendNotificationEmail;
  const updateStatusFn = deps.updateNotificationEmailStatus || updateNotificationEmailStatus;

  const result = await sendFn({ to, type, title, message });

  if (notificationId) {
    if (result.status === 'SENT') {
      await updateStatusFn({
        id: notificationId,
        emailStatus: 'SENT',
        incrementRetry: isRetry,
        lastError: null,
      });
    } else if (result.status === 'SKIPPED') {
      await updateStatusFn({
        id: notificationId,
        emailStatus: 'SKIPPED',
        incrementRetry: false,
        lastError: result.errorSummary,
      });
    } else {
      await updateStatusFn({
        id: notificationId,
        emailStatus: 'FAILED',
        incrementRetry: true,
        lastError: result.errorSummary,
      });
    }
  }

  return result;
}

function scheduleEmailAsync(payload) {
  setImmediate(() => {
    deliverEmailAndTrack(payload).catch((err) => {
      console.error('[Email] Async delivery error:', err.message);
    });
  });
}

/**
 * Retries eligible FAILED email notifications using atomic DB claiming (FOR UPDATE SKIP LOCKED).
 */
export async function retryFailedNotificationEmails(deps = {}) {
  const maxRetries = deps.maxRetries ?? config.smtp.maxRetries;
  const claimFn = deps.claimFailedEmailsForRetry || claimFailedEmailsForRetry;
  const deliverFn = deps.deliverEmailAndTrack || deliverEmailAndTrack;

  const claimed = await claimFn({ maxRetries, limit: 20 });
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const row of claimed) {
    const to = row.user_email || row.recipient_email;
    const res = await deliverFn({
      notificationId: row.id,
      to,
      type: row.type,
      title: row.title,
      message: row.message,
      isRetry: true,
    });
    if (res.status === 'SENT') sent += 1;
    else if (res.status === 'SKIPPED') skipped += 1;
    else failed += 1;
  }

  return {
    claimedCount: claimed.length,
    sent,
    failed,
    skipped,
  };
}

/**
 * Sends payment confirmation email (for linked users or unlinked active families) non-blockingly.
 */
export async function dispatchPaymentEmailIfEligible({ payment, due }, deps = {}) {
  try {
    const findLinked = deps.findLinkedUserForFamily || findLinkedUserForFamily;
    const findUnlinked = deps.findUnlinkedFamilyMaintenanceRecipient || findUnlinkedFamilyMaintenanceRecipient;
    const insertFn = deps.insertNotification || insertNotification;
    const deliverFn = deps.deliverEmailAndTrack || deliverEmailAndTrack;

    const linked = await findLinked(due.familyId);
    const periodLabel = `${due.billingYear}-${String(due.billingMonth).padStart(2, '0')}`;
    const payDateStr = String(payment.paymentDate).slice(0, 10);

    if (linked) {
      if (!linked.email_enabled || !linked.user_email) return { status: 'SKIPPED' };
      const flatLabel = `${linked.wing}-${linked.flat_number}`;
      const title = `Maintenance Payment Received (${flatLabel})`;
      const message = `Payment of ${formatInr(payment.amountPaid)} for ${periodLabel} was recorded on ${payDateStr} (${payment.paymentMode}). Remaining balance: ${formatInr(due.outstandingAmount)}.`;
      return deliverFn({
        notificationId: null,
        to: linked.user_email,
        type: 'MAINTENANCE_PAYMENT_CONFIRMED',
        title,
        message,
      });
    }

    // Unlinked active family: maintenance-only email using families.email (never exposed in user APIs)
    const unlinked = await findUnlinked(due.familyId);
    if (!unlinked) return { status: 'SKIPPED' };

    const flatLabel = `${unlinked.wing}-${unlinked.flat_number}`;
    const title = `Maintenance Payment Received (${flatLabel})`;
    const message = `Payment of ${formatInr(payment.amountPaid)} for ${periodLabel} was recorded on ${payDateStr} (${payment.paymentMode}). Remaining balance: ${formatInr(due.outstandingAmount)}.`;

    const ins = await insertFn({
      recipientUserId: null,
      recipientEmail: unlinked.family_email,
      familyId: due.familyId,
      type: 'MAINTENANCE_PAYMENT_CONFIRMED',
      title,
      message,
      entityType: 'maintenance_payments',
      entityId: payment.id,
      idempotencyKey: `payment-confirmation-email:${payment.id}`,
      emailStatus: 'PENDING',
    });

    if (ins.inserted && ins.id) {
      return deliverFn({
        notificationId: ins.id,
        to: unlinked.family_email,
        type: 'MAINTENANCE_PAYMENT_CONFIRMED',
        title,
        message,
      });
    }
    return { status: 'SKIPPED' };
  } catch (err) {
    console.error('[Email] Payment email dispatch failed:', err.message);
    return { status: 'FAILED' };
  }
}

/**
 * Dispatches reminder emails for unlinked active families (user_id IS NULL) on scheduled runs.
 */
export async function dispatchUnlinkedMaintenanceReminderEmails(referenceDate = new Date(), deps = {}) {
  const ist = getIstDateParts(referenceDate);
  if (ist.day < 5) return { matched: 0, sent: 0 };

  const fetchUnlinked = deps.findUnlinkedDuesForReminders || findUnlinkedDuesForReminders;
  const insertFn = deps.insertNotification || insertNotification;
  const deliverFn = deps.deliverEmailAndTrack || deliverEmailAndTrack;

  const isPreDue = ist.day <= 10;
  const dues = await fetchUnlinked({
    billingYear: ist.year,
    billingMonth: ist.month,
    statuses: isPreDue ? ['PENDING', 'PARTIAL'] : ['PENDING', 'PARTIAL', 'OVERDUE'],
  });

  let sent = 0;
  for (const d of dues) {
    const periodLabel = `${d.billing_year}-${String(d.billing_month).padStart(2, '0')}`;
    const title = isPreDue
      ? `Maintenance Due Reminder (${d.wing}-${d.flat_number})`
      : `Overdue Maintenance Notice (${d.wing}-${d.flat_number})`;
    const lateFeeNote =
      Number(d.late_fee) > 0
        ? `Includes recorded late fee of ${formatInr(d.late_fee)}.`
        : 'A ₹100.00 late fee applies on delayed payments after the 10th.';
    const message = isPreDue
      ? `Your maintenance due of ${formatInr(d.outstanding_amount)} for ${periodLabel} is due on ${d.due_date}. Please pay on or before the 10th to avoid late fees.`
      : `Your maintenance of ${formatInr(d.outstanding_amount)} for ${periodLabel} (due ${d.due_date}) is overdue. ${lateFeeNote}`;

    const ins = await insertFn({
      recipientUserId: null,
      recipientEmail: d.family_email,
      familyId: d.family_id,
      type: isPreDue ? 'MAINTENANCE_DUE_REMINDER' : 'MAINTENANCE_OVERDUE_NOTICE',
      title,
      message,
      entityType: 'maintenance_dues',
      entityId: d.due_id,
      idempotencyKey: isPreDue
        ? `maint-due-email:${d.due_id}:${ist.dateStr}`
        : `maint-overdue-email:${d.due_id}`,
      emailStatus: 'PENDING',
    });

    if (ins.inserted && ins.id) {
      const r = await deliverFn({
        notificationId: ins.id,
        to: d.family_email,
        type: isPreDue ? 'MAINTENANCE_DUE_REMINDER' : 'MAINTENANCE_OVERDUE_NOTICE',
        title,
        message,
      });
      if (r.status === 'SENT') sent += 1;
    }
  }

  return { matched: dues.length, sent };
}

export async function getMyNotificationPreferences(userId, deps = {}) {
  const fetchPrefs = deps.getUserNotificationPreferences || getUserNotificationPreferences;
  return fetchPrefs(userId);
}

export async function updateMyNotificationPreferences(
  { userId, inAppEnabled, emailEnabled, maintenanceReminders, ipAddress = null },
  deps = {}
) {
  const fetchPrefs = deps.getUserNotificationPreferences || getUserNotificationPreferences;
  const savePrefs = deps.upsertUserNotificationPreferences || upsertUserNotificationPreferences;
  const writeAudit = deps.createAuditLog || createAuditLog;

  const current = await fetchPrefs(userId);
  const nextPrefs = {
    userId,
    inAppEnabled: inAppEnabled !== undefined ? Boolean(inAppEnabled) : current.inAppEnabled,
    emailEnabled: emailEnabled !== undefined ? Boolean(emailEnabled) : current.emailEnabled,
    maintenanceReminders:
      maintenanceReminders !== undefined ? Boolean(maintenanceReminders) : current.maintenanceReminders,
  };

  const saved = await savePrefs(nextPrefs);
  await writeAudit({
    userId,
    action: 'UPDATE_NOTIFICATION_PREFERENCES',
    entityType: 'notification_preferences',
    entityId: userId,
    oldValues: current,
    newValues: saved,
    ipAddress,
  });

  return saved;
}

export async function getNotificationDeliveryStatus(deps = {}) {
  const fetchSummary = deps.getEmailDeliveryStatusSummary || getEmailDeliveryStatusSummary;
  return fetchSummary();
}

export async function sendAdminTestNotification({ userId, ipAddress = null }, deps = {}) {
  const insertFn = deps.insertNotification || insertNotification;
  const writeAudit = deps.createAuditLog || createAuditLog;
  const ts = Date.now();

  const res = await insertFn({
    recipientUserId: userId,
    type: 'SYSTEM_ALERT',
    title: 'System Notification Test',
    message: 'This is a verified in-app system notification test for your administrator account.',
    entityType: 'users',
    entityId: userId,
    idempotencyKey: `admin-test:${userId}:${ts}`,
    emailStatus: 'NOT_REQUIRED',
  });

  await writeAudit({
    userId,
    action: 'SEND_TEST_NOTIFICATION',
    entityType: 'notifications',
    entityId: res.id || 0,
    oldValues: null,
    newValues: { id: res.id, type: 'SYSTEM_ALERT' },
    ipAddress,
  });

  return { notificationId: res.id, type: 'SYSTEM_ALERT' };
}
