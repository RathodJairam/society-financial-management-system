import pool from '../config/db.js';

const SAFE_USER_COLUMNS = `
  u.id,
  u.role_id,
  r.name AS role_name,
  u.full_name,
  u.email,
  u.phone,
  u.is_active,
  u.last_login_at,
  u.created_at,
  u.updated_at
`;

/**
 * Finds a role row by its unique name.
 */
export async function findRoleByName(roleName, connection = pool) {
  const [rows] = await connection.query(
    'SELECT id, name, description FROM roles WHERE name = ? LIMIT 1',
    [roleName]
  );
  return rows[0] || null;
}

/**
 * Finds a user by ID without returning password_hash.
 */
export async function findUserByIdSafe(id, connection = pool) {
  const [rows] = await connection.query(
    `SELECT ${SAFE_USER_COLUMNS}
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     WHERE u.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Checks whether an email already exists (optionally excluding a user ID).
 */
export async function findUserByEmailExists(email, excludeUserId = null, connection = pool) {
  const sql = excludeUserId
    ? 'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1'
    : 'SELECT id FROM users WHERE email = ? LIMIT 1';
  const params = excludeUserId ? [email, excludeUserId] : [email];
  const [rows] = await connection.query(sql, params);
  return rows.length > 0;
}

/**
 * Inserts a new user record and returns its generated ID.
 */
export async function createUserRecord({ roleId, fullName, email, phone, passwordHash }, connection = pool) {
  const [result] = await connection.query(
    `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_active)
     VALUES (?, ?, ?, ?, ?, TRUE)`,
    [roleId, fullName, email, phone || null, passwordHash]
  );
  return result.insertId;
}

/**
 * Lists users with optional role/status filters and pagination (never returns password_hash).
 */
export async function listUsers({ page, limit, role, isActive }) {
  const conditions = [];
  const params = [];

  if (role) {
    conditions.push('r.name = ?');
    params.push(role);
  }

  if (typeof isActive === 'boolean') {
    conditions.push('u.is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${SAFE_USER_COLUMNS}
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     ${whereClause}
     ORDER BY u.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

/**
 * Updates permitted profile fields only (full_name, email, phone).
 */
export async function updateUserProfile(id, { fullName, email, phone }, connection = pool) {
  await connection.query(
    `UPDATE users
     SET full_name = ?, email = ?, phone = ?
     WHERE id = ?`,
    [fullName, email, phone || null, id]
  );
}

/**
 * Updates a user's role_id.
 */
export async function updateUserRole(id, roleId, connection = pool) {
  await connection.query('UPDATE users SET role_id = ? WHERE id = ?', [roleId, id]);
}

/**
 * Updates a user's is_active status.
 */
export async function updateUserStatus(id, isActive, connection = pool) {
  await connection.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
}

/**
 * Counts currently active ADMIN users (used to protect the last active ADMIN).
 */
export async function countActiveAdmins(connection = pool) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS count
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     WHERE r.name = 'ADMIN' AND u.is_active = TRUE`
  );
  return Number(rows[0]?.count || 0);
}
