import pool from '../config/db.js';

/**
 * Inserts an immutable audit log entry into `audit_logs`.
 * Accepts an optional transaction connection; defaults to the shared pool.
 * Never pass plain-text passwords, password hashes, or JWT secrets.
 */
export async function createAuditLog(
  { userId = null, action, entityType, entityId, oldValues = null, newValues = null, ipAddress = null },
  connection = pool
) {
  await connection.query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      action,
      entityType,
      entityId,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      ipAddress,
    ]
  );
}
