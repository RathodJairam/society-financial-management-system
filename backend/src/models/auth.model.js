import pool from '../config/db.js';

const FAMILY_FLAT_JOIN = `
  LEFT JOIN families fam ON fam.user_id = u.id AND fam.is_active = TRUE
  LEFT JOIN flats fl ON fam.flat_id = fl.id
`;

const FAMILY_FLAT_COLUMNS = `
  fam.id AS family_id,
  fam.flat_id,
  fam.head_name AS family_head_name,
  fam.resident_type,
  fam.member_count,
  fam.move_in_date,
  fl.wing,
  fl.flat_number,
  fl.flat_type,
  fl.floor_number
`;

/**
 * Finds a user by email (including role name, optional linked family/flat, and password_hash for login verification).
 */
export async function findUserByEmail(email) {
  const [rows] = await pool.query(
    `SELECT
       u.id,
       u.role_id,
       r.name AS role_name,
       u.full_name,
       u.email,
       u.phone,
       u.password_hash,
       u.is_active,
       u.last_login_at,
       u.created_at,
       ${FAMILY_FLAT_COLUMNS}
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     ${FAMILY_FLAT_JOIN}
     WHERE u.email = ?
     LIMIT 1`,
    [email]
  );

  return rows[0] || null;
}

/**
 * Finds a user by ID without returning password_hash.
 */
export async function findUserById(id) {
  const [rows] = await pool.query(
    `SELECT
       u.id,
       u.role_id,
       r.name AS role_name,
       u.full_name,
       u.email,
       u.phone,
       u.is_active,
       u.last_login_at,
       u.created_at,
       ${FAMILY_FLAT_COLUMNS}
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     ${FAMILY_FLAT_JOIN}
     WHERE u.id = ?
     LIMIT 1`,
    [id]
  );

  return rows[0] || null;
}

/**
 * Updates last_login_at timestamp after successful authentication.
 */
export async function updateLastLogin(userId) {
  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [userId]);
}
