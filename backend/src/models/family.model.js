import pool from '../config/db.js';

const FAMILY_SELECT = `
  fam.id,
  fam.flat_id,
  fl.wing,
  fl.flat_number,
  fam.user_id,
  fam.head_name,
  fam.phone,
  fam.email,
  fam.member_count,
  fam.resident_type,
  fam.move_in_date,
  fam.move_out_date,
  fam.is_active,
  fam.created_at,
  fam.updated_at
`;

/**
 * Finds a family by ID with joined flat wing/flat_number.
 */
export async function findFamilyById(id, connection = pool) {
  const [rows] = await connection.query(
    `SELECT ${FAMILY_SELECT}
     FROM families fam
     INNER JOIN flats fl ON fam.flat_id = fl.id
     WHERE fam.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Finds an active family currently assigned to a flat (optionally excluding a family ID).
 */
export async function findActiveFamilyByFlatId(flatId, excludeFamilyId = null, connection = pool) {
  const sql = excludeFamilyId
    ? 'SELECT id FROM families WHERE flat_id = ? AND is_active = TRUE AND id <> ? LIMIT 1'
    : 'SELECT id FROM families WHERE flat_id = ? AND is_active = TRUE LIMIT 1';
  const params = excludeFamilyId ? [flatId, excludeFamilyId] : [flatId];
  const [rows] = await connection.query(sql, params);
  return rows[0] || null;
}

/**
 * Checks if a user_id is already linked to a family (optionally excluding a family ID).
 */
export async function findFamilyByUserId(userId, excludeFamilyId = null, connection = pool) {
  const sql = excludeFamilyId
    ? 'SELECT id FROM families WHERE user_id = ? AND id <> ? LIMIT 1'
    : 'SELECT id FROM families WHERE user_id = ? LIMIT 1';
  const params = excludeFamilyId ? [userId, excludeFamilyId] : [userId];
  const [rows] = await connection.query(sql, params);
  return rows[0] || null;
}

/**
 * Inserts a new family record and returns its generated ID.
 */
export async function createFamilyRecord(
  { flatId, userId, headName, phone, email, memberCount, residentType, moveInDate },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO families (flat_id, user_id, head_name, phone, email, member_count, resident_type, move_in_date, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
    [flatId, userId || null, headName, phone, email || null, memberCount, residentType, moveInDate]
  );
  return result.insertId;
}

/**
 * Lists families with pagination and optional flatId, residentType, isActive filters.
 */
export async function listFamilies({ page, limit, flatId, residentType, isActive }) {
  const conditions = [];
  const params = [];

  if (flatId) {
    conditions.push('fam.flat_id = ?');
    params.push(flatId);
  }
  if (residentType) {
    conditions.push('fam.resident_type = ?');
    params.push(residentType);
  }
  if (typeof isActive === 'boolean') {
    conditions.push('fam.is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM families fam
     INNER JOIN flats fl ON fam.flat_id = fl.id
     ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${FAMILY_SELECT}
     FROM families fam
     INNER JOIN flats fl ON fam.flat_id = fl.id
     ${whereClause}
     ORDER BY fam.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

/**
 * Updates family details.
 */
export async function updateFamilyRecord(
  id,
  { flatId, userId, headName, phone, email, memberCount, residentType, moveInDate, moveOutDate },
  connection = pool
) {
  await connection.query(
    `UPDATE families
     SET flat_id = ?,
         user_id = ?,
         head_name = ?,
         phone = ?,
         email = ?,
         member_count = ?,
         resident_type = ?,
         move_in_date = ?,
         move_out_date = ?
     WHERE id = ?`,
    [
      flatId,
      userId || null,
      headName,
      phone,
      email || null,
      memberCount,
      residentType,
      moveInDate,
      moveOutDate || null,
      id,
    ]
  );
}

/**
 * Updates family active status and move_out_date.
 */
export async function updateFamilyStatus(id, isActive, moveOutDate, connection = pool) {
  await connection.query(
    'UPDATE families SET is_active = ?, move_out_date = ? WHERE id = ?',
    [isActive ? 1 : 0, moveOutDate, id]
  );
}
