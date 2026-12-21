import pool from '../config/db.js';

const BUDGET_SELECT = `
  b.id,
  b.financial_year,
  b.category_id,
  COALESCE(ec.name, 'Annual Overall Budget') AS category_name,
  b.allocated_amount,
  b.created_by,
  u.full_name AS created_by_name,
  b.notes,
  b.created_at,
  b.updated_at
`;

export async function findBudgetById(id, connection = pool, forUpdate = false) {
  const lock = forUpdate ? 'FOR UPDATE' : '';
  const [rows] = await connection.query(
    `SELECT ${BUDGET_SELECT}
     FROM budgets b
     LEFT JOIN expense_categories ec ON b.category_id = ec.id
     INNER JOIN users u ON b.created_by = u.id
     WHERE b.id = ?
     LIMIT 1
     ${lock}`,
    [id]
  );
  return rows[0] || null;
}

export async function findDuplicateBudget(financialYear, categoryId, excludeId = null, connection = pool) {
  const conditions = ['financial_year = ?'];
  const params = [financialYear];

  if (categoryId === null || categoryId === undefined) {
    conditions.push('category_id IS NULL');
  } else {
    conditions.push('category_id = ?');
    params.push(categoryId);
  }

  if (excludeId) {
    conditions.push('id <> ?');
    params.push(excludeId);
  }

  const [rows] = await connection.query(
    `SELECT id FROM budgets WHERE ${conditions.join(' AND ')} LIMIT 1`,
    params
  );
  return rows.length > 0;
}

export async function createBudgetRecord(
  { financialYear, categoryId, allocatedAmount, createdBy, notes },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO budgets (financial_year, category_id, allocated_amount, created_by, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [financialYear, categoryId ?? null, allocatedAmount, createdBy, notes || null]
  );
  return result.insertId;
}

export async function listBudgets({ page, limit, financialYear, categoryId }) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push('b.financial_year = ?');
    params.push(financialYear);
  }
  if (categoryId !== undefined && categoryId !== null) {
    conditions.push('b.category_id = ?');
    params.push(categoryId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM budgets b ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${BUDGET_SELECT}
     FROM budgets b
     LEFT JOIN expense_categories ec ON b.category_id = ec.id
     INNER JOIN users u ON b.created_by = u.id
     ${whereClause}
     ORDER BY b.financial_year DESC, b.category_id IS NOT NULL, ec.name ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

export async function updateBudgetRecord(id, { allocatedAmount, notes }, connection = pool) {
  await connection.query(
    'UPDATE budgets SET allocated_amount = ?, notes = ? WHERE id = ?',
    [allocatedAmount, notes || null, id]
  );
}

/**
 * Computes actual recorded expenses from the `expenses` table only
 * (never counting PENDING or REJECTED expense_requests).
 */
export async function getActualRecordedExpenses(financialYear, categoryId = null, connection = pool) {
  const sql =
    categoryId === null
      ? 'SELECT COALESCE(SUM(amount_paid), 0.00) AS actual_spent FROM expenses WHERE financial_year = ?'
      : 'SELECT COALESCE(SUM(amount_paid), 0.00) AS actual_spent FROM expenses WHERE financial_year = ? AND category_id = ?';
  const params = categoryId === null ? [financialYear] : [financialYear, categoryId];
  const [rows] = await connection.query(sql, params);
  return Number(rows[0]?.actual_spent || 0);
}

export async function getBudgetsWithActuals(financialYear = null) {
  const whereClause = financialYear ? 'WHERE b.financial_year = ?' : '';
  const params = financialYear ? [financialYear] : [];

  const [rows] = await pool.query(
    `SELECT
       b.id,
       b.financial_year,
       b.category_id,
       COALESCE(ec.name, 'Annual Overall Budget') AS category_name,
       b.allocated_amount,
       b.notes,
       CASE
         WHEN b.category_id IS NULL THEN (
           SELECT COALESCE(SUM(e.amount_paid), 0.00)
           FROM expenses e
           WHERE e.financial_year = b.financial_year
         )
         ELSE (
           SELECT COALESCE(SUM(e.amount_paid), 0.00)
           FROM expenses e
           WHERE e.financial_year = b.financial_year AND e.category_id = b.category_id
         )
       END AS actual_recorded_expenses
     FROM budgets b
     LEFT JOIN expense_categories ec ON b.category_id = ec.id
     ${whereClause}
     ORDER BY b.financial_year DESC, b.category_id IS NOT NULL, ec.name ASC`,
    params
  );

  return rows;
}
