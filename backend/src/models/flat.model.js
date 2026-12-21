import pool from '../config/db.js';

/**
 * Finds a flat by ID.
 */
export async function findFlatById(id, connection = pool) {
  const [rows] = await connection.query(
    `SELECT
       f.id,
       f.wing,
       f.flat_number,
       f.floor_number,
       f.flat_type,
       f.area_sqft,
       f.monthly_maintenance_base,
       f.occupancy_status,
       f.created_at,
       f.updated_at
     FROM flats f
     WHERE f.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Checks whether a (wing, flat_number) combination already exists.
 */
export async function findFlatByWingNumberExists(wing, flatNumber, excludeId = null, connection = pool) {
  const sql = excludeId
    ? 'SELECT id FROM flats WHERE wing = ? AND flat_number = ? AND id <> ? LIMIT 1'
    : 'SELECT id FROM flats WHERE wing = ? AND flat_number = ? LIMIT 1';
  const params = excludeId ? [wing, flatNumber, excludeId] : [wing, flatNumber];
  const [rows] = await connection.query(sql, params);
  return rows.length > 0;
}

/**
 * Inserts a new flat and returns its generated ID.
 */
export async function createFlatRecord(
  { wing, flatNumber, floorNumber, flatType, areaSqft, monthlyMaintenanceBase, occupancyStatus },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO flats (wing, flat_number, floor_number, flat_type, area_sqft, monthly_maintenance_base, occupancy_status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [wing, flatNumber, floorNumber, flatType, areaSqft, monthlyMaintenanceBase, occupancyStatus]
  );
  return result.insertId;
}

/**
 * Lists flats with pagination and optional occupancy_status / wing / flat_type filters.
 */
export async function listFlats({ page, limit, occupancyStatus, wing, flatType }) {
  const conditions = [];
  const params = [];

  if (occupancyStatus) {
    conditions.push('f.occupancy_status = ?');
    params.push(occupancyStatus);
  }
  if (wing) {
    conditions.push('f.wing = ?');
    params.push(wing);
  }
  if (flatType) {
    conditions.push('f.flat_type = ?');
    params.push(flatType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM flats f ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT
       f.id,
       f.wing,
       f.flat_number,
       f.floor_number,
       f.flat_type,
       f.area_sqft,
       f.monthly_maintenance_base,
       f.occupancy_status,
       f.created_at,
       f.updated_at
     FROM flats f
     ${whereClause}
     ORDER BY f.wing ASC, f.flat_number ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

/**
 * Updates flat details.
 */
export async function updateFlatRecord(
  id,
  { wing, flatNumber, floorNumber, flatType, areaSqft, monthlyMaintenanceBase, occupancyStatus },
  connection = pool
) {
  await connection.query(
    `UPDATE flats
     SET wing = ?,
         flat_number = ?,
         floor_number = ?,
         flat_type = ?,
         area_sqft = ?,
         monthly_maintenance_base = ?,
         occupancy_status = ?
     WHERE id = ?`,
    [wing, flatNumber, floorNumber, flatType, areaSqft, monthlyMaintenanceBase, occupancyStatus, id]
  );
}

/**
 * Updates only a flat's occupancy_status.
 */
export async function updateFlatOccupancy(id, occupancyStatus, connection = pool) {
  await connection.query('UPDATE flats SET occupancy_status = ? WHERE id = ?', [occupancyStatus, id]);
}
