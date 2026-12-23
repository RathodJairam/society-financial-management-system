import pool from '../config/db.js';

export async function getBudgetsForFy(financialYear) {
  const [rows] = await pool.query(
    `SELECT
       b.id,
       b.financial_year,
       b.category_id,
       c.name AS category_name,
       ROUND(b.allocated_amount, 2) AS allocated_amount,
       b.notes
     FROM budgets b
     LEFT JOIN expense_categories c ON c.id = b.category_id
     WHERE b.financial_year = ?
     ORDER BY (b.category_id IS NULL) DESC, c.name ASC, b.id ASC`,
    [financialYear]
  );
  return rows;
}

export async function getCategoryExpensesForFy(financialYear) {
  const [rows] = await pool.query(
    `SELECT
       c.id AS category_id,
       c.name AS category_name,
       COUNT(e.id) AS transaction_count,
       COUNT(DISTINCT CONCAT(e.expense_year, '-', LPAD(e.expense_month, 2, '0'))) AS active_months,
       ROUND(COALESCE(SUM(e.amount_paid), 0), 2) AS spent_amount
     FROM expense_categories c
     LEFT JOIN expenses e
       ON e.category_id = c.id AND e.financial_year = ?
     WHERE c.is_active = TRUE
     GROUP BY c.id, c.name
     ORDER BY spent_amount DESC, c.name ASC`,
    [financialYear]
  );
  return rows;
}

export async function getMonthlyExpensesForFy(financialYear) {
  const [rows] = await pool.query(
    `SELECT
       e.expense_year,
       e.expense_month,
       COUNT(*) AS transaction_count,
       ROUND(SUM(e.amount_paid), 2) AS total_amount
     FROM expenses e
     WHERE e.financial_year = ?
     GROUP BY e.expense_year, e.expense_month
     ORDER BY e.expense_year ASC, e.expense_month ASC`,
    [financialYear]
  );
  return rows;
}

export async function getYearlyExpenseTotals() {
  const [rows] = await pool.query(
    `SELECT
       e.financial_year,
       COUNT(*) AS transaction_count,
       COUNT(DISTINCT CONCAT(e.expense_year, '-', LPAD(e.expense_month, 2, '0'))) AS recorded_months,
       ROUND(SUM(e.amount_paid), 2) AS total_amount
     FROM expenses e
     GROUP BY e.financial_year
     ORDER BY e.financial_year ASC`
  );
  return rows;
}

/**
 * Fetches actual recorded expenses (without any personal/resident fields) for anomaly detection.
 */
export async function getAllExpensesForAnomalyAnalysis() {
  const [rows] = await pool.query(
    `SELECT
       e.id AS expense_id,
       e.category_id,
       c.name AS category_name,
       ROUND(e.amount_paid, 2) AS amount_paid,
       DATE_FORMAT(e.payment_date, '%Y-%m-%d') AS payment_date,
       e.financial_year,
       e.is_recurring
     FROM expenses e
     INNER JOIN expense_categories c ON c.id = e.category_id
     ORDER BY e.payment_date ASC, e.id ASC`
  );
  return rows;
}

/**
 * Aggregated society-wide maintenance dues by billing period (no resident PII).
 */
export async function getMaintenancePeriodAggregates(financialYear) {
  const [rows] = await pool.query(
    `SELECT
       md.billing_year,
       md.billing_month,
       md.financial_year,
       DATE_FORMAT(MAX(md.due_date), '%Y-%m-%d') AS due_date,
       ROUND(SUM(md.total_due), 2) AS total_due,
       ROUND(SUM(md.paid_amount), 2) AS total_collected,
       ROUND(SUM(md.outstanding_amount), 2) AS total_outstanding
     FROM maintenance_dues md
     WHERE md.financial_year = ?
     GROUP BY md.billing_year, md.billing_month, md.financial_year
     ORDER BY md.billing_year ASC, md.billing_month ASC`,
    [financialYear]
  );
  return rows;
}

/**
 * Aggregated payment counts & late counts per billing period (separate query avoids double-counting dues).
 */
export async function getMaintenancePaymentPeriodStats(financialYear) {
  const [rows] = await pool.query(
    `SELECT
       md.billing_year,
       md.billing_month,
       COUNT(mp.id) AS payment_count,
       ROUND(COALESCE(SUM(mp.amount_paid), 0), 2) AS payments_sum,
       SUM(CASE WHEN mp.is_late_payment = 1 THEN 1 ELSE 0 END) AS late_payment_count
     FROM maintenance_dues md
     LEFT JOIN maintenance_payments mp ON mp.due_id = md.id
     WHERE md.financial_year = ?
     GROUP BY md.billing_year, md.billing_month
     ORDER BY md.billing_year ASC, md.billing_month ASC`,
    [financialYear]
  );
  return rows;
}

/**
 * Anonymized total base monthly billing across active occupied families.
 */
export async function getActiveExpectedMonthlyDue() {
  const [[row]] = await pool.query(
    `SELECT ROUND(COALESCE(SUM(fl.monthly_maintenance_base), 0), 2) AS expected_monthly_due
     FROM families fam
     INNER JOIN flats fl ON fam.flat_id = fl.id
     WHERE fam.is_active = TRUE`
  );
  return Number(row?.expected_monthly_due || 0);
}
