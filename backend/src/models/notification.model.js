import pool from '../config/db.js';

/**
 * Inserts a single notification safely; returns null if duplicate idempotency_key exists.
 */
export async function insertNotification(
  {
    recipientUserId = null,
    recipientEmail = null,
    familyId = null,
    type,
    title,
    message,
    entityType = null,
    entityId = null,
    idempotencyKey = null,
    emailStatus = 'NOT_REQUIRED',
  },
  connection = pool
) {
  try {
    const [result] = await connection.query(
      `INSERT INTO notifications (
         recipient_user_id,
         recipient_email,
         family_id,
         type,
         title,
         message,
         entity_type,
         entity_id,
         idempotency_key,
         email_status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        recipientUserId,
        recipientEmail,
        familyId,
        type,
        title,
        message,
        entityType,
        entityId,
        idempotencyKey,
        emailStatus,
      ]
    );
    return { inserted: true, id: result.insertId };
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY' && idempotencyKey) {
      return { inserted: false, duplicate: true, id: null };
    }
    throw err;
  }
}

/**
 * Bulk-inserts notifications inside a transaction using INSERT IGNORE for idempotency safety.
 */
export async function insertNotificationsBulk(rows, connection = pool) {
  if (!rows.length) return 0;

  const values = rows.map((r) => [
    r.recipientUserId ?? null,
    r.recipientEmail ?? null,
    r.familyId ?? null,
    r.type,
    r.title,
    r.message,
    r.entityType ?? null,
    r.entityId ?? null,
    r.idempotencyKey ?? null,
    r.emailStatus ?? 'NOT_REQUIRED',
  ]);

  const [result] = await connection.query(
    `INSERT IGNORE INTO notifications (
       recipient_user_id,
       recipient_email,
       family_id,
       type,
       title,
       message,
       entity_type,
       entity_id,
       idempotency_key,
       email_status
     ) VALUES ?`,
    [values]
  );

  return result.affectedRows;
}

const CATEGORY_TYPE_MAP = {
  MAINTENANCE: ['MAINTENANCE_DUE_REMINDER', 'MAINTENANCE_OVERDUE'],
  PAYMENT: ['MAINTENANCE_PAYMENT_CONFIRMED'],
  EXPENSE: ['EXPENSE_REQUEST_SUBMITTED', 'EXPENSE_REQUEST_PAID'],
  APPROVAL: [
    'EXPENSE_REQUEST_APPROVED',
    'EXPENSE_REQUEST_REJECTED',
    'ACTIVITY_SUBMITTED',
    'ACTIVITY_APPROVED',
    'ACTIVITY_REJECTED',
  ],
  ANNOUNCEMENT: ['ANNOUNCEMENT', 'SOCIETY_ACTIVITY_PUBLISHED'],
  SYSTEM: ['SYSTEM_ALERT'],
};

/**
 * Lists only the authenticated user's notifications (newest first) with pagination.
 * Never exposes recipient_email or other users' records.
 */
export async function listUserNotifications({
  userId,
  limit,
  offset,
  unreadOnly = false,
  category = 'ALL',
}) {
  const conditions = ['recipient_user_id = ?'];
  const params = [userId];

  if (unreadOnly) {
    conditions.push('is_read = 0');
  }

  if (category && category !== 'ALL' && CATEGORY_TYPE_MAP[category]) {
    const types = CATEGORY_TYPE_MAP[category];
    conditions.push(`type IN (${types.map(() => '?').join(', ')})`);
    params.push(...types);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [rows] = await pool.query(
    `SELECT
       id,
       type,
       title,
       message,
       entity_type,
       entity_id,
       is_read,
       read_at,
       created_at
     FROM notifications
     ${whereClause}
     ORDER BY created_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total FROM notifications ${whereClause}`,
    params
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
  };
}

/**
 * Returns unread notification count for the authenticated user.
 */
export async function countUserUnreadNotifications(userId) {
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS unread_count
     FROM notifications
     WHERE recipient_user_id = ? AND is_read = 0`,
    [userId]
  );
  return Number(row?.unread_count || 0);
}

/**
 * Marks a single notification as read ONLY if owned by `userId`.
 */
export async function markNotificationAsReadById({ notificationId, userId }) {
  const [result] = await pool.query(
    `UPDATE notifications
     SET is_read = 1, read_at = COALESCE(read_at, NOW())
     WHERE id = ? AND recipient_user_id = ?`,
    [notificationId, userId]
  );
  if (result.affectedRows === 0) {
    return null;
  }

  const [rows] = await pool.query(
    `SELECT id, type, title, message, entity_type, entity_id, is_read, read_at, created_at
     FROM notifications
     WHERE id = ? AND recipient_user_id = ?
     LIMIT 1`,
    [notificationId, userId]
  );
  return rows[0] || null;
}

/**
 * Marks all unread notifications owned by `userId` as read.
 */
export async function markAllUserNotificationsAsRead(userId) {
  const [result] = await pool.query(
    `UPDATE notifications
     SET is_read = 1, read_at = NOW()
     WHERE recipient_user_id = ? AND is_read = 0`,
    [userId]
  );
  return result.affectedRows;
}

/**
 * Inserts a new announcement record.
 */
export async function insertAnnouncement({ title, message, targetRole, createdBy }, connection = pool) {
  const [result] = await connection.query(
    `INSERT INTO announcements (title, message, target_role, created_by, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [title, message, targetRole, createdBy]
  );
  return result.insertId;
}

/**
 * Finds active users eligible for a targetRole ('ALL' or a specific role name).
 */
export async function findActiveUsersForTargetRole(targetRole, connection = pool) {
  const params = [];
  let roleFilter = '';
  if (targetRole !== 'ALL') {
    roleFilter = 'AND r.name = ?';
    params.push(targetRole);
  }

  const [rows] = await connection.query(
    `SELECT u.id, u.email, COALESCE(np.email_enabled, 1) AS email_enabled
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN notification_preferences np ON np.user_id = u.id
     WHERE u.is_active = TRUE
       AND (COALESCE(np.in_app_enabled, 1) = 1 OR COALESCE(np.email_enabled, 1) = 1)
       ${roleFilter}
     ORDER BY u.id ASC`,
    params
  );
  return rows;
}

/**
 * Lists active announcements visible to `userRole` (either target_role = 'ALL' or matching role).
 */
export async function listActiveAnnouncementsForRole({ userRole, limit, offset }) {
  const [rows] = await pool.query(
    `SELECT
       a.id,
       a.title,
       a.message,
       a.target_role,
       u.full_name AS created_by_name,
       a.created_at
     FROM announcements a
     INNER JOIN users u ON u.id = a.created_by
     WHERE a.is_active = 1
       AND (a.target_role = 'ALL' OR a.target_role = ?)
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ? OFFSET ?`,
    [userRole, Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM announcements a
     WHERE a.is_active = 1
       AND (a.target_role = 'ALL' OR a.target_role = ?)`,
    [userRole]
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
  };
}

/**
 * Returns linked active user & notification preferences for a family.
 */
export async function findLinkedUserForFamily(familyId) {
  const [rows] = await pool.query(
    `SELECT
       fam.id AS family_id,
       fam.user_id,
       u.email AS user_email,
       fl.wing,
       fl.flat_number,
       COALESCE(np.in_app_enabled, 1) AS in_app_enabled,
       COALESCE(np.email_enabled, 1) AS email_enabled,
       COALESCE(np.maintenance_reminders, 1) AS maintenance_reminders
     FROM families fam
     INNER JOIN flats fl ON fl.id = fam.flat_id
     INNER JOIN users u ON u.id = fam.user_id
     LEFT JOIN notification_preferences np ON np.user_id = u.id
     WHERE fam.id = ? AND fam.is_active = TRUE AND u.is_active = TRUE
     LIMIT 1`,
    [familyId]
  );
  return rows[0] || null;
}

/**
 * Returns email recipient info for an active unlinked family (user_id IS NULL) for maintenance-only emails.
 */
export async function findUnlinkedFamilyMaintenanceRecipient(familyId) {
  const [rows] = await pool.query(
    `SELECT
       fam.id AS family_id,
       fam.email AS family_email,
       fl.wing,
       fl.flat_number
     FROM families fam
     INNER JOIN flats fl ON fl.id = fam.flat_id
     WHERE fam.id = ?
       AND fam.is_active = TRUE
       AND fam.user_id IS NULL
       AND fam.email IS NOT NULL
       AND TRIM(fam.email) != ''
     LIMIT 1`,
    [familyId]
  );
  return rows[0] || null;
}

/**
 * Returns active users matching any role in `roleNames` with in_app_enabled=1 or email_enabled=1.
 */
export async function findActiveUsersByRoles(roleNames, { excludeUserId = null } = {}) {
  if (!roleNames.length) return [];
  const params = [roleNames];
  let excludeClause = '';
  if (excludeUserId) {
    excludeClause = 'AND u.id != ?';
    params.push(Number(excludeUserId));
  }

  const [rows] = await pool.query(
    `SELECT
       u.id,
       u.email,
       r.name AS role_name,
       COALESCE(np.in_app_enabled, 1) AS in_app_enabled,
       COALESCE(np.email_enabled, 1) AS email_enabled
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN notification_preferences np ON np.user_id = u.id
     WHERE u.is_active = TRUE
       AND r.name IN (?)
       AND (COALESCE(np.in_app_enabled, 1) = 1 OR COALESCE(np.email_enabled, 1) = 1)
       ${excludeClause}
     ORDER BY u.id ASC`,
    params
  );
  return rows;
}

/**
 * Checks whether a specific user is active and returns their notification preferences.
 */
export async function findEligibleUserForInApp(userId) {
  const [rows] = await pool.query(
    `SELECT
       u.id,
       u.email,
       COALESCE(np.in_app_enabled, 1) AS in_app_enabled,
       COALESCE(np.email_enabled, 1) AS email_enabled,
       COALESCE(np.maintenance_reminders, 1) AS maintenance_reminders
     FROM users u
     LEFT JOIN notification_preferences np ON np.user_id = u.id
     WHERE u.id = ? AND u.is_active = TRUE
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

/**
 * Fetches unpaid/partial maintenance dues for the given billing month/year
 * joined with linked active resident users who have maintenance_reminders=1.
 */
export async function findDuesForReminders({ billingYear, billingMonth, statuses }) {
  const [rows] = await pool.query(
    `SELECT
       md.id AS due_id,
       md.family_id,
       fam.user_id,
       u.email AS user_email,
       fl.wing,
       fl.flat_number,
       md.billing_year,
       md.billing_month,
       md.financial_year,
       md.base_amount,
       md.late_fee,
       md.paid_amount,
       md.total_due,
       md.outstanding_amount,
       DATE_FORMAT(md.due_date, '%Y-%m-%d') AS due_date,
       md.status,
       COALESCE(np.in_app_enabled, 1) AS in_app_enabled,
       COALESCE(np.email_enabled, 1) AS email_enabled
     FROM maintenance_dues md
     INNER JOIN families fam ON fam.id = md.family_id AND fam.is_active = TRUE
     INNER JOIN flats fl ON fl.id = md.flat_id
     INNER JOIN users u ON u.id = fam.user_id AND u.is_active = TRUE
     LEFT JOIN notification_preferences np ON np.user_id = u.id
     WHERE md.billing_year = ?
       AND md.billing_month = ?
       AND md.status IN (?)
       AND md.outstanding_amount > 0
       AND COALESCE(np.maintenance_reminders, 1) = 1
       AND (COALESCE(np.in_app_enabled, 1) = 1 OR COALESCE(np.email_enabled, 1) = 1)
     ORDER BY md.id ASC`,
    [billingYear, billingMonth, statuses]
  );
  return rows;
}

/**
 * Fetches unpaid/partial dues for active unlinked families (user_id IS NULL) for maintenance-only emails.
 */
export async function findUnlinkedDuesForReminders({ billingYear, billingMonth, statuses }) {
  const [rows] = await pool.query(
    `SELECT
       md.id AS due_id,
       md.family_id,
       fam.email AS family_email,
       fl.wing,
       fl.flat_number,
       md.billing_year,
       md.billing_month,
       md.financial_year,
       md.late_fee,
       md.outstanding_amount,
       DATE_FORMAT(md.due_date, '%Y-%m-%d') AS due_date,
       md.status
     FROM maintenance_dues md
     INNER JOIN families fam ON fam.id = md.family_id
       AND fam.is_active = TRUE
       AND fam.user_id IS NULL
       AND fam.email IS NOT NULL
       AND TRIM(fam.email) != ''
     INNER JOIN flats fl ON fl.id = md.flat_id
     WHERE md.billing_year = ?
       AND md.billing_month = ?
       AND md.status IN (?)
       AND md.outstanding_amount > 0
     ORDER BY md.id ASC`,
    [billingYear, billingMonth, statuses]
  );
  return rows;
}

/**
 * Updates email delivery status, sent_at, retry_count, and last_error safely.
 */
export async function updateNotificationEmailStatus({
  id,
  emailStatus,
  incrementRetry = false,
  lastError = null,
}) {
  const retryExpr = incrementRetry ? 'retry_count = retry_count + 1,' : '';
  const sentAtExpr = emailStatus === 'SENT' ? 'sent_at = NOW(),' : '';
  await pool.query(
    `UPDATE notifications
     SET email_status = ?,
         ${retryExpr}
         ${sentAtExpr}
         last_error = ?
     WHERE id = ?`,
    [emailStatus, lastError ? String(lastError).slice(0, 255) : null, id]
  );
}

/**
 * Atomically claims eligible FAILED email notifications (retry_count < maxRetries)
 * by transitioning them to PENDING inside a transaction with FOR UPDATE SKIP LOCKED.
 */
export async function claimFailedEmailsForRetry({ maxRetries = 3, limit = 20 } = {}) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT
         n.id,
         n.recipient_user_id,
         n.recipient_email,
         u.email AS user_email,
         n.type,
         n.title,
         n.message,
         n.retry_count,
         n.created_at
       FROM notifications n
       LEFT JOIN users u ON u.id = n.recipient_user_id AND u.is_active = TRUE
       LEFT JOIN notification_preferences np ON np.user_id = n.recipient_user_id
       WHERE n.email_status = 'FAILED'
         AND n.retry_count < ?
         AND (
           (n.recipient_user_id IS NOT NULL AND u.id IS NOT NULL AND COALESCE(np.email_enabled, 1) = 1)
           OR (n.recipient_user_id IS NULL AND n.recipient_email IS NOT NULL)
         )
       ORDER BY n.created_at ASC, n.id ASC
       LIMIT ?
       FOR UPDATE OF n SKIP LOCKED`,
      [Number(maxRetries), Number(limit)]
    );

    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      await connection.query(
        `UPDATE notifications SET email_status = 'PENDING' WHERE id IN (?)`,
        [ids]
      );
    }

    await connection.commit();
    return rows;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Returns a user's notification preferences (or defaults if no row exists).
 */
export async function getUserNotificationPreferences(userId) {
  const [rows] = await pool.query(
    `SELECT user_id, in_app_enabled, email_enabled, maintenance_reminders, updated_at
     FROM notification_preferences
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (!rows.length) {
    return {
      userId: Number(userId),
      inAppEnabled: true,
      emailEnabled: true,
      maintenanceReminders: true,
      updatedAt: null,
    };
  }

  const row = rows[0];
  return {
    userId: Number(row.user_id),
    inAppEnabled: Boolean(row.in_app_enabled),
    emailEnabled: Boolean(row.email_enabled),
    maintenanceReminders: Boolean(row.maintenance_reminders),
    updatedAt: row.updated_at,
  };
}

/**
 * Upserts a user's notification preferences.
 */
export async function upsertUserNotificationPreferences({
  userId,
  inAppEnabled,
  emailEnabled,
  maintenanceReminders,
}) {
  await pool.query(
    `INSERT INTO notification_preferences (
       user_id,
       in_app_enabled,
       email_enabled,
       maintenance_reminders
     ) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       in_app_enabled = VALUES(in_app_enabled),
       email_enabled = VALUES(email_enabled),
       maintenance_reminders = VALUES(maintenance_reminders)`,
    [userId, inAppEnabled ? 1 : 0, emailEnabled ? 1 : 0, maintenanceReminders ? 1 : 0]
  );

  return getUserNotificationPreferences(userId);
}

/**
 * Returns aggregate email delivery counts without exposing recipient emails or private content.
 */
export async function getEmailDeliveryStatusSummary() {
  const [rows] = await pool.query(
    `SELECT email_status, COUNT(*) AS count
     FROM notifications
     GROUP BY email_status`
  );

  const summary = {
    NOT_REQUIRED: 0,
    PENDING: 0,
    SENT: 0,
    FAILED: 0,
    SKIPPED: 0,
    total: 0,
  };

  for (const r of rows) {
    const cnt = Number(r.count || 0);
    summary[r.email_status] = cnt;
    summary.total += cnt;
  }

  return summary;
}
