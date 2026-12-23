import pool from '../config/db.js';

const FY_EXPR_PAYMENT = `
  CASE
    WHEN MONTH(mp.payment_date) >= 4 THEN CONCAT(YEAR(mp.payment_date), '-', YEAR(mp.payment_date) + 1)
    ELSE CONCAT(YEAR(mp.payment_date) - 1, '-', YEAR(mp.payment_date))
  END
`;

function buildDueFilter({ financialYear, startDate, endDate, wing, paymentStatus }) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push('md.financial_year = ?');
    params.push(financialYear);
  }
  if (startDate) {
    conditions.push('md.due_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('md.due_date <= ?');
    params.push(endDate);
  }
  if (wing) {
    conditions.push('fl.wing = ?');
    params.push(wing);
  }
  if (paymentStatus) {
    conditions.push('md.status = ?');
    params.push(paymentStatus);
  }

  return {
    joinFlat: wing ? 'INNER JOIN flats fl ON md.flat_id = fl.id' : '',
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function buildPaymentFilter({ financialYear, startDate, endDate, wing, paymentStatus }) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push(`(${FY_EXPR_PAYMENT}) = ?`);
    params.push(financialYear);
  }
  if (startDate) {
    conditions.push('DATE(mp.payment_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(mp.payment_date) <= ?');
    params.push(endDate);
  }
  if (wing) {
    conditions.push('fl.wing = ?');
    params.push(wing);
  }
  if (paymentStatus) {
    conditions.push('md.status = ?');
    params.push(paymentStatus);
  }

  const needsDueJoin = Boolean(wing || paymentStatus);
  const joinSql = needsDueJoin
    ? `INNER JOIN maintenance_dues md ON mp.due_id = md.id${wing ? ' INNER JOIN flats fl ON md.flat_id = fl.id' : ''}`
    : '';

  return {
    joinSql,
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function buildExpenseFilter({ financialYear, startDate, endDate, categoryId }, alias = 'e') {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push(`${alias}.financial_year = ?`);
    params.push(financialYear);
  }
  if (startDate) {
    conditions.push(`${alias}.payment_date >= ?`);
    params.push(startDate);
  }
  if (endDate) {
    conditions.push(`${alias}.payment_date <= ?`);
    params.push(endDate);
  }
  if (categoryId) {
    conditions.push(`${alias}.category_id = ?`);
    params.push(categoryId);
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

/**
 * 1. Dashboard Overview Aggregates
 */
export async function getOverviewStats({
  financialYear = null,
  startDate = null,
  endDate = null,
  categoryId = null,
  wing = null,
  paymentStatus = null,
} = {}) {
  const dueFilter = buildDueFilter({ financialYear, startDate, endDate, wing, paymentStatus });
  const payFilter = buildPaymentFilter({ financialYear, startDate, endDate, wing, paymentStatus });

  const reqConditions = [];
  const reqParams = [];
  if (financialYear) {
    reqConditions.push('financial_year = ?');
    reqParams.push(financialYear);
  }
  if (startDate) {
    reqConditions.push('expense_date >= ?');
    reqParams.push(startDate);
  }
  if (endDate) {
    reqConditions.push('expense_date <= ?');
    reqParams.push(endDate);
  }
  if (categoryId) {
    reqConditions.push('category_id = ?');
    reqParams.push(categoryId);
  }

  const approvedWhere = ["status IN ('APPROVED', 'PAID')", ...reqConditions].join(' AND ');
  const pendingWhere = ["status = 'PENDING'", ...reqConditions].join(' AND ');
  const expFilter = buildExpenseFilter({ financialYear, startDate, endDate, categoryId }, 'e');

  const budgetConditions = categoryId ? ['category_id = ?'] : ['category_id IS NULL'];
  const budgetParams = categoryId ? [categoryId] : [];
  if (financialYear) {
    budgetConditions.push('financial_year = ?');
    budgetParams.push(financialYear);
  }

  const [
    [dueRows],
    [payRows],
    [reqRows],
    [pendingReqRows],
    [expRows],
    [flatRows],
    [familyRows],
    [wingRows],
    [catRows],
    [budgetRows],
  ] = await Promise.all([
    pool.query(
      `SELECT
         COALESCE(SUM(md.total_due), 0.00) AS total_generated,
         COALESCE(SUM(md.outstanding_amount), 0.00) AS total_outstanding,
         COUNT(DISTINCT CASE WHEN md.status = 'PAID' THEN md.family_id END) AS paid_families,
         COUNT(DISTINCT CASE WHEN md.status = 'PARTIAL' THEN md.family_id END) AS partial_families,
         COUNT(DISTINCT CASE WHEN md.status IN ('PENDING', 'OVERDUE') OR md.outstanding_amount > 0 THEN md.family_id END) AS unpaid_defaulter_families
       FROM maintenance_dues md
       ${dueFilter.joinFlat}
       ${dueFilter.whereClause}`,
      dueFilter.params
    ),
    // Collected maintenance strictly from actual payment records
    pool.query(
      `SELECT COALESCE(SUM(mp.amount_paid), 0.00) AS total_collected
       FROM maintenance_payments mp
       ${payFilter.joinSql}
       ${payFilter.whereClause}`,
      payFilter.params
    ),
    // Approved expense requests (APPROVED or PAID)
    pool.query(
      `SELECT COALESCE(SUM(amount), 0.00) AS total_approved_requests
       FROM expense_requests
       WHERE ${approvedWhere}`,
      reqParams
    ),
    // Pending expense approvals
    pool.query(
      `SELECT
         COUNT(*) AS pending_approval_count,
         COALESCE(SUM(amount), 0.00) AS pending_approval_amount
       FROM expense_requests
       WHERE ${pendingWhere}`,
      reqParams
    ),
    // Actual recorded expenses strictly from expenses table
    pool.query(
      `SELECT
         COUNT(*) AS recorded_expense_count,
         COALESCE(SUM(e.amount_paid), 0.00) AS total_recorded_expenses
       FROM expenses e
       ${expFilter.whereClause}`,
      expFilter.params
    ),
    pool.query(
      `SELECT
         COUNT(*) AS total_flats,
         SUM(CASE WHEN occupancy_status IN ('OCCUPIED_OWNER', 'OCCUPIED_TENANT') THEN 1 ELSE 0 END) AS occupied_flats,
         SUM(CASE WHEN occupancy_status = 'VACANT' THEN 1 ELSE 0 END) AS vacant_flats
       FROM flats`
    ),
    pool.query('SELECT COUNT(*) AS active_families FROM families WHERE is_active = TRUE'),
    pool.query('SELECT DISTINCT wing FROM flats ORDER BY wing ASC'),
    pool.query('SELECT id, name FROM expense_categories WHERE is_active = TRUE ORDER BY name ASC'),
    // Annual budget allocation (category_id IS NULL unless categoryId filter is set)
    pool.query(
      `SELECT COALESCE(SUM(allocated_amount), 0.00) AS total_annual_budget
       FROM budgets
       WHERE ${budgetConditions.join(' AND ')}`,
      budgetParams
    ),
  ]);

  return {
    dues: dueRows[0],
    payments: payRows[0],
    expenseRequests: reqRows[0],
    pendingRequests: pendingReqRows[0],
    expenses: expRows[0],
    flats: flatRows[0],
    families: familyRows[0],
    wings: wingRows.map((w) => w.wing),
    categories: catRows.map((c) => ({ id: c.id, name: c.name })),
    budget: budgetRows[0],
  };
}

/**
 * Helper for previous-period comparison (income & recorded expenses)
 */
export async function getPeriodTotals({ financialYear = null, startDate = null, endDate = null, categoryId = null, wing = null, paymentStatus = null }) {
  const payFilter = buildPaymentFilter({ financialYear, startDate, endDate, wing, paymentStatus });
  const expFilter = buildExpenseFilter({ financialYear, startDate, endDate, categoryId }, 'e');

  const [[payRow], [expRow]] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(mp.amount_paid), 0.00) AS total
       FROM maintenance_payments mp
       ${payFilter.joinSql}
       ${payFilter.whereClause}`,
      payFilter.params
    ),
    pool.query(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(e.amount_paid), 0.00) AS total
       FROM expenses e
       ${expFilter.whereClause}`,
      expFilter.params
    ),
  ]);

  return {
    incomeCount: Number(payRow[0]?.cnt || 0),
    totalIncome: Number(payRow[0]?.total || 0),
    expenseCount: Number(expRow[0]?.cnt || 0),
    totalRecordedExpenses: Number(expRow[0]?.total || 0),
  };
}

/**
 * 2. Monthly Income (maintenance_payments), Maintenance Dues, & Expense (expenses) Report
 */
export async function getMonthlyIncomeAndExpense({ financialYear, startDate, endDate, categoryId, wing, paymentStatus }) {
  const payFilter = buildPaymentFilter({ financialYear, startDate, endDate, wing, paymentStatus });
  const expFilter = buildExpenseFilter({ financialYear, startDate, endDate, categoryId }, 'e');
  const dueFilter = buildDueFilter({ financialYear, startDate, endDate, wing, paymentStatus });

  const [[incomeRows], [expenseRows], [dueRows]] = await Promise.all([
    pool.query(
      `SELECT
         MONTH(mp.payment_date) AS month_num,
         COALESCE(SUM(mp.amount_paid), 0.00) AS maintenance_collected
       FROM maintenance_payments mp
       ${payFilter.joinSql}
       ${payFilter.whereClause}
       GROUP BY MONTH(mp.payment_date)`,
      payFilter.params
    ),
    pool.query(
      `SELECT
         e.expense_month AS month_num,
         COALESCE(SUM(e.amount_paid), 0.00) AS recorded_expenses
       FROM expenses e
       ${expFilter.whereClause}
       GROUP BY e.expense_month`,
      expFilter.params
    ),
    pool.query(
      `SELECT
         md.billing_month AS month_num,
         COALESCE(SUM(md.total_due), 0.00) AS maintenance_due,
         COALESCE(SUM(md.outstanding_amount), 0.00) AS maintenance_outstanding
       FROM maintenance_dues md
       ${dueFilter.joinFlat}
       ${dueFilter.whereClause}
       GROUP BY md.billing_month`,
      dueFilter.params
    ),
  ]);

  return { incomeRows, expenseRows, dueRows };
}

/**
 * 3. Expense Analytics
 */
export async function getExpenseAnalyticsData({ financialYear, startDate, endDate, categoryId }) {
  const expFilter = buildExpenseFilter({ financialYear, startDate, endDate, categoryId }, 'e');
  const whereClause = expFilter.whereClause;
  const params = expFilter.params;

  const [[totalsRows], [byCategory], [byVendor], [byMonth], [byFinancialYear]] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*) AS expense_count,
         COALESCE(SUM(e.amount_paid), 0.00) AS total_recorded_expenses
       FROM expenses e
       ${whereClause}`,
      params
    ),
    pool.query(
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
    ),
    pool.query(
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
    ),
    pool.query(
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
    ),
    pool.query(
      `SELECT
         e.financial_year,
         COUNT(e.id) AS expense_count,
         COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
       FROM expenses e
       ${whereClause}
       GROUP BY e.financial_year
       ORDER BY e.financial_year ASC`,
      params
    ),
  ]);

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
export async function getMaintenanceAnalyticsData({ financialYear, startDate, endDate, wing, paymentStatus }) {
  const dueFilter = buildDueFilter({ financialYear, startDate, endDate, wing, paymentStatus });
  const payFilter = buildPaymentFilter({ financialYear, startDate, endDate, wing, paymentStatus });

  const lateWhere = payFilter.whereClause
    ? `${payFilter.whereClause} AND mp.is_late_payment = TRUE`
    : 'WHERE mp.is_late_payment = TRUE';
  const lateJoin = wing
    ? 'INNER JOIN maintenance_dues md ON mp.due_id = md.id INNER JOIN flats fl ON md.flat_id = fl.id INNER JOIN families fam ON mp.family_id = fam.id'
    : paymentStatus
      ? 'INNER JOIN maintenance_dues md ON mp.due_id = md.id INNER JOIN families fam ON mp.family_id = fam.id INNER JOIN flats fl ON fam.flat_id = fl.id'
      : 'INNER JOIN families fam ON mp.family_id = fam.id INNER JOIN flats fl ON fam.flat_id = fl.id';

  const [[duesRows], [payTotalRows], [monthlyCollection], [lateFamilies]] = await Promise.all([
    pool.query(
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
       ${dueFilter.joinFlat}
       ${dueFilter.whereClause}`,
      dueFilter.params
    ),
    pool.query(
      `SELECT COALESCE(SUM(mp.amount_paid), 0.00) AS total_collected_payments
       FROM maintenance_payments mp
       ${payFilter.joinSql}
       ${payFilter.whereClause}`,
      payFilter.params
    ),
    pool.query(
      `SELECT
         YEAR(mp.payment_date) AS payment_year,
         MONTH(mp.payment_date) AS payment_month,
         COUNT(mp.id) AS payment_count,
         COALESCE(SUM(mp.amount_paid), 0.00) AS total_collected
       FROM maintenance_payments mp
       ${payFilter.joinSql}
       ${payFilter.whereClause}
       GROUP BY YEAR(mp.payment_date), MONTH(mp.payment_date)
       ORDER BY payment_year ASC, payment_month ASC`,
      payFilter.params
    ),
    pool.query(
      `SELECT
         fam.id AS family_id,
         fam.head_name,
         fl.wing,
         fl.flat_number,
         COUNT(mp.id) AS late_payment_count,
         COALESCE(SUM(mp.late_fee_included), 0.00) AS total_late_fees_paid
       FROM maintenance_payments mp
       ${lateJoin}
       ${lateWhere}
       GROUP BY fam.id, fam.head_name, fl.wing, fl.flat_number
       ORDER BY late_payment_count DESC, total_late_fees_paid DESC
       LIMIT 10`,
      payFilter.params
    ),
  ]);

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
export async function getRecentTransactionsData({
  page,
  limit,
  financialYear = null,
  startDate = null,
  endDate = null,
  categoryId = null,
  wing = null,
  paymentStatus = null,
  type = 'ALL',
}) {
  const offset = (page - 1) * limit;

  const payFilter = buildPaymentFilter({ financialYear, startDate, endDate, wing, paymentStatus });
  const expFilter = buildExpenseFilter({ financialYear, startDate, endDate, categoryId }, 'e');

  const includePayments = type === 'ALL' || type === 'MAINTENANCE_PAYMENT';
  const includeExpenses = type === 'ALL' || type === 'RECORDED_EXPENSE';

  const queries = [];
  const params = [];

  if (includePayments) {
    queries.push(`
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
      ${payFilter.whereClause}
    `);
    params.push(...payFilter.params);
  }

  if (includeExpenses) {
    queries.push(`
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
      ${expFilter.whereClause}
    `);
    params.push(...expFilter.params);
  }

  const unionSql = queries.join(' UNION ALL ');

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM (${unionSql}) AS unified_count`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT * FROM (${unionSql}) AS unified_tx
     ORDER BY transaction_date DESC, source_id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}
