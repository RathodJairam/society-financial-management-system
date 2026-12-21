import pool from '../config/db.js';

const FY_EXPR_PAYMENT = `
  CASE
    WHEN MONTH(mp.payment_date) >= 4 THEN CONCAT(YEAR(mp.payment_date), '-', YEAR(mp.payment_date) + 1)
    ELSE CONCAT(YEAR(mp.payment_date) - 1, '-', YEAR(mp.payment_date))
  END
`;

/**
 * 1. Dashboard Overview Aggregates
 */
export async function getOverviewStats(financialYear = null) {
  const dueWhere = financialYear ? 'WHERE financial_year = ?' : '';
  const dueParams = financialYear ? [financialYear] : [];

  const [dueRows] = await pool.query(
    `SELECT
       COALESCE(SUM(total_due), 0.00) AS total_generated,
       COALESCE(SUM(outstanding_amount), 0.00) AS total_outstanding,
       COUNT(DISTINCT CASE WHEN status = 'PAID' THEN family_id END) AS paid_families,
       COUNT(DISTINCT CASE WHEN status = 'PARTIAL' THEN family_id END) AS partial_families,
       COUNT(DISTINCT CASE WHEN status IN ('PENDING', 'OVERDUE') OR outstanding_amount > 0 THEN family_id END) AS unpaid_defaulter_families
     FROM maintenance_dues
     ${dueWhere}`,
    dueParams
  );

  // Collected maintenance strictly from actual payment records
  const payWhere = financialYear ? `WHERE (${FY_EXPR_PAYMENT}) = ?` : '';
  const payParams = financialYear ? [financialYear] : [];
  const [payRows] = await pool.query(
    `SELECT COALESCE(SUM(mp.amount_paid), 0.00) AS total_collected
     FROM maintenance_payments mp
     ${payWhere}`,
    payParams
  );

  // Approved expense requests (APPROVED or PAID)
  const reqWhere = financialYear
    ? "WHERE status IN ('APPROVED', 'PAID') AND financial_year = ?"
    : "WHERE status IN ('APPROVED', 'PAID')";
  const [reqRows] = await pool.query(
    `SELECT COALESCE(SUM(amount), 0.00) AS total_approved_requests
     FROM expense_requests
     ${reqWhere}`,
    dueParams
  );

  // Actual recorded expenses strictly from expenses table
  const expWhere = financialYear ? 'WHERE financial_year = ?' : '';
  const [expRows] = await pool.query(
    `SELECT
       COUNT(*) AS recorded_expense_count,
       COALESCE(SUM(amount_paid), 0.00) AS total_recorded_expenses
     FROM expenses
     ${expWhere}`,
    dueParams
  );

  // Society counts
  const [flatRows] = await pool.query(
    `SELECT
       COUNT(*) AS total_flats,
       SUM(CASE WHEN occupancy_status IN ('OCCUPIED_OWNER', 'OCCUPIED_TENANT') THEN 1 ELSE 0 END) AS occupied_flats,
       SUM(CASE WHEN occupancy_status = 'VACANT' THEN 1 ELSE 0 END) AS vacant_flats
     FROM flats`
  );
  const [familyRows] = await pool.query(
    'SELECT COUNT(*) AS active_families FROM families WHERE is_active = TRUE'
  );

  // Annual budget allocation (category_id IS NULL); if no annual budget exists, 0.00
  const budgetWhere = financialYear
    ? 'WHERE category_id IS NULL AND financial_year = ?'
    : 'WHERE category_id IS NULL';
  const [budgetRows] = await pool.query(
    `SELECT COALESCE(SUM(allocated_amount), 0.00) AS total_annual_budget
     FROM budgets
     ${budgetWhere}`,
    dueParams
  );

  return {
    dues: dueRows[0],
    payments: payRows[0],
    expenseRequests: reqRows[0],
    expenses: expRows[0],
    flats: flatRows[0],
    families: familyRows[0],
    budget: budgetRows[0],
  };
}

/**
 * 2. Monthly Income (maintenance_payments) & Expense (expenses) Report
 */
export async function getMonthlyIncomeAndExpense({ financialYear, startDate, endDate }) {
  const payConditions = [];
  const payParams = [];
  const expConditions = [];
  const expParams = [];

  if (financialYear) {
    payConditions.push(`(${FY_EXPR_PAYMENT}) = ?`);
    payParams.push(financialYear);
    expConditions.push('e.financial_year = ?');
    expParams.push(financialYear);
  }
  if (startDate) {
    payConditions.push('DATE(mp.payment_date) >= ?');
    payParams.push(startDate);
    expConditions.push('e.payment_date >= ?');
    expParams.push(startDate);
  }
  if (endDate) {
    payConditions.push('DATE(mp.payment_date) <= ?');
    payParams.push(endDate);
    expConditions.push('e.payment_date <= ?');
    expParams.push(endDate);
  }

  const payWhere = payConditions.length > 0 ? `WHERE ${payConditions.join(' AND ')}` : '';
  const expWhere = expConditions.length > 0 ? `WHERE ${expConditions.join(' AND ')}` : '';

  const [incomeRows] = await pool.query(
    `SELECT
       MONTH(mp.payment_date) AS month_num,
       COALESCE(SUM(mp.amount_paid), 0.00) AS maintenance_collected
     FROM maintenance_payments mp
     ${payWhere}
     GROUP BY MONTH(mp.payment_date)`,
    payParams
  );

  const [expenseRows] = await pool.query(
    `SELECT
       e.expense_month AS month_num,
       COALESCE(SUM(e.amount_paid), 0.00) AS recorded_expenses
     FROM expenses e
     ${expWhere}
     GROUP BY e.expense_month`,
    expParams
  );

  return { incomeRows, expenseRows };
}

/**
 * 3. Expense Analytics
 */
export async function getExpenseAnalyticsData({ financialYear, startDate, endDate }) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push('e.financial_year = ?');
    params.push(financialYear);
  }
  if (startDate) {
    conditions.push('e.payment_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('e.payment_date <= ?');
    params.push(endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [totalsRows] = await pool.query(
    `SELECT
       COUNT(*) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_recorded_expenses
     FROM expenses e
     ${whereClause}`,
    params
  );

  const [byCategory] = await pool.query(
    `SELECT
       ec.id AS category_id,
       ec.name AS category_name,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     INNER JOIN expense_categories ec ON e.category_id = ec.id
     ${whereClause}
     GROUP BY ec.id, ec.name
     ORDER BY total_amount DESC`,
    params
  );

  const [byVendor] = await pool.query(
    `SELECT
       v.id AS vendor_id,
       COALESCE(v.name, 'Unassigned / Direct') AS vendor_name,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     LEFT JOIN vendors v ON e.vendor_id = v.id
     ${whereClause}
     GROUP BY v.id, v.name
     ORDER BY total_amount DESC`,
    params
  );

  const [byMonth] = await pool.query(
    `SELECT
       e.expense_year,
       e.expense_month,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     ${whereClause}
     GROUP BY e.expense_year, e.expense_month
     ORDER BY e.expense_year ASC, e.expense_month ASC`,
    params
  );

  const [byFinancialYear] = await pool.query(
    `SELECT
       e.financial_year,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     ${whereClause}
     GROUP BY e.financial_year
     ORDER BY e.financial_year ASC`,
    params
  );

  return {
    totals: totalsRows[0],
    byCategory,
    byVendor,
    byMonth,
    byFinancialYear,
  };
}

/**
 * 4. Maintenance Analytics
 */
export async function getMaintenanceAnalyticsData({ financialYear }) {
  const dueWhere = financialYear ? 'WHERE md.financial_year = ?' : '';
  const dueParams = financialYear ? [financialYear] : [];

  const [duesRows] = await pool.query(
    `SELECT
       COUNT(*) AS dues_count,
       COALESCE(SUM(md.total_due), 0.00) AS total_generated_dues,
       COALESCE(SUM(md.outstanding_amount), 0.00) AS total_outstanding,
       COALESCE(SUM(md.late_fee), 0.00) AS total_late_fees,
       SUM(CASE WHEN md.status = 'PAID' THEN 1 ELSE 0 END) AS paid_count,
       SUM(CASE WHEN md.status = 'PARTIAL' THEN 1 ELSE 0 END) AS partial_count,
       SUM(CASE WHEN md.status = 'PENDING' THEN 1 ELSE 0 END) AS pending_count,
       SUM(CASE WHEN md.status = 'OVERDUE' THEN 1 ELSE 0 END) AS overdue_count
     FROM maintenance_dues md
     ${dueWhere}`,
    dueParams
  );

  const payWhere = financialYear ? `WHERE (${FY_EXPR_PAYMENT}) = ?` : '';
  const [payTotalRows] = await pool.query(
    `SELECT COALESCE(SUM(mp.amount_paid), 0.00) AS total_collected_payments
     FROM maintenance_payments mp
     ${payWhere}`,
    dueParams
  );

  const [monthlyCollection] = await pool.query(
    `SELECT
       YEAR(mp.payment_date) AS payment_year,
       MONTH(mp.payment_date) AS payment_month,
       COUNT(mp.id) AS payment_count,
       COALESCE(SUM(mp.amount_paid), 0.00) AS total_collected
     FROM maintenance_payments mp
     ${payWhere}
     GROUP BY YEAR(mp.payment_date), MONTH(mp.payment_date)
     ORDER BY payment_year ASC, payment_month ASC`,
    dueParams
  );

  const lateWhere = financialYear
    ? `WHERE mp.is_late_payment = TRUE AND (${FY_EXPR_PAYMENT}) = ?`
    : 'WHERE mp.is_late_payment = TRUE';
  const [lateFamilies] = await pool.query(
    `SELECT
       fam.id AS family_id,
       fam.head_name,
       fl.wing,
       fl.flat_number,
       COUNT(mp.id) AS late_payment_count,
       COALESCE(SUM(mp.late_fee_included), 0.00) AS total_late_fees_paid
     FROM maintenance_payments mp
     INNER JOIN families fam ON mp.family_id = fam.id
     INNER JOIN flats fl ON fam.flat_id = fl.id
     ${lateWhere}
     GROUP BY fam.id, fam.head_name, fl.wing, fl.flat_number
     ORDER BY late_payment_count DESC, total_late_fees_paid DESC
     LIMIT 10`,
    dueParams
  );

  return {
    duesSummary: duesRows[0],
    totalCollectedPayments: Number(payTotalRows[0]?.total_collected_payments || 0),
    monthlyCollection,
    lateFamilies,
  };
}

/**
 * 5. Recent Transactions (UNION ALL of maintenance_payments and expenses)
 */
export async function getRecentTransactionsData({ page, limit }) {
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM maintenance_payments) +
       (SELECT COUNT(*) FROM expenses) AS total`
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT * FROM (
       SELECT
         'MAINTENANCE_PAYMENT' AS transaction_type,
         mp.id AS source_id,
         mp.payment_date AS transaction_date,
         mp.amount_paid AS amount,
         mp.payment_mode AS payment_mode,
         mp.reference_number AS reference,
         CONCAT('Maintenance payment - ', fl.wing, '-', fl.flat_number, ' (', fam.head_name, ')') AS description
       FROM maintenance_payments mp
       INNER JOIN maintenance_dues md ON mp.due_id = md.id
       INNER JOIN families fam ON mp.family_id = fam.id
       INNER JOIN flats fl ON md.flat_id = fl.id

       UNION ALL

       SELECT
         'RECORDED_EXPENSE' AS transaction_type,
         e.id AS source_id,
         CAST(e.payment_date AS DATETIME) AS transaction_date,
         e.amount_paid AS amount,
         e.payment_mode AS payment_mode,
         e.payment_reference AS reference,
         CONCAT(ec.name, ': ', er.title) AS description
       FROM expenses e
       INNER JOIN expense_requests er ON e.expense_request_id = er.id
       INNER JOIN expense_categories ec ON e.category_id = ec.id
     ) AS unified_tx
     ORDER BY transaction_date DESC, source_id DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );

  return { rows, total };
}
