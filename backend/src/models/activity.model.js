import pool from '../config/db.js';

const ACTIVITY_SELECT = `
  a.id,
  a.title,
  a.description,
  a.activity_date,
  a.financial_year,
  a.is_cost_related,
  a.estimated_cost,
  a.status,
  a.approval_status,
  a.approved_by,
  approver.full_name AS approved_by_name,
  a.approval_remarks,
  a.approved_at,
  a.created_by,
  creator.full_name AS created_by_name,
  a.created_at,
  a.updated_at
`;

export async function findActivityById(id, connection = pool, forUpdate = false) {
  const lock = forUpdate ? 'FOR UPDATE' : '';
  const [rows] = await connection.query(
    `SELECT ${ACTIVITY_SELECT}
     FROM activities a
     INNER JOIN users creator ON a.created_by = creator.id
     LEFT JOIN users approver ON a.approved_by = approver.id
     WHERE a.id = ?
     LIMIT 1
     ${lock}`,
    [id]
  );
  return rows[0] || null;
}

export async function findDuplicateActivity(title, activityDate, excludeId = null, connection = pool) {
  const sql = excludeId
    ? 'SELECT id FROM activities WHERE title = ? AND activity_date = ? AND id <> ? LIMIT 1'
    : 'SELECT id FROM activities WHERE title = ? AND activity_date = ? LIMIT 1';
  const params = excludeId ? [title, activityDate, excludeId] : [title, activityDate];
  const [rows] = await connection.query(sql, params);
  return rows.length > 0;
}

export async function createActivityRecord(
  { title, description, activityDate, financialYear, isCostRelated, estimatedCost, createdBy },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO activities
       (title, description, activity_date, financial_year, is_cost_related, estimated_cost, status, approval_status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 'PLANNED', 'PENDING', ?)`,
    [title, description || null, activityDate, financialYear, isCostRelated ? 1 : 0, estimatedCost, createdBy]
  );
  return result.insertId;
}

export async function listActivities({ page, limit, financialYear, status, approvalStatus, isCostRelated }) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push('a.financial_year = ?');
    params.push(financialYear);
  }
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  if (approvalStatus) {
    conditions.push('a.approval_status = ?');
    params.push(approvalStatus);
  }
  if (typeof isCostRelated === 'boolean') {
    conditions.push('a.is_cost_related = ?');
    params.push(isCostRelated ? 1 : 0);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM activities a ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${ACTIVITY_SELECT}
     FROM activities a
     INNER JOIN users creator ON a.created_by = creator.id
     LEFT JOIN users approver ON a.approved_by = approver.id
     ${whereClause}
     ORDER BY a.activity_date DESC, a.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

export async function updateActivityRecord(
  id,
  { title, description, activityDate, financialYear, isCostRelated, estimatedCost },
  connection = pool
) {
  await connection.query(
    `UPDATE activities
     SET title = ?,
         description = ?,
         activity_date = ?,
         financial_year = ?,
         is_cost_related = ?,
         estimated_cost = ?
     WHERE id = ?`,
    [title, description || null, activityDate, financialYear, isCostRelated ? 1 : 0, estimatedCost, id]
  );
}

export async function updateActivityApproval(
  id,
  { approvalStatus, approvedBy, approvalRemarks },
  connection = pool
) {
  await connection.query(
    `UPDATE activities
     SET approval_status = ?,
         approved_by = ?,
         approval_remarks = ?,
         approved_at = NOW()
     WHERE id = ?`,
    [approvalStatus, approvedBy, approvalRemarks || null, id]
  );
}

export async function updateActivityLifecycleStatus(id, status, connection = pool) {
  await connection.query('UPDATE activities SET status = ? WHERE id = ?', [status, id]);
}
