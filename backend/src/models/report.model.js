import pool from '../config/db.js';

const FY_EXPR_PAYMENT = `
  CASE
    WHEN MONTH(mp.payment_date) >= 4 THEN CONCAT(YEAR(mp.payment_date), '-', YEAR(mp.payment_date) + 1)
    ELSE CONCAT(YEAR(mp.payment_date) - 1, '-', YEAR(mp.payment_date))
  END
`;

/**
 * Fetches total maintenance collected per April–March financial year
 * and total recorded expenses per April–March financial year separately
 * to prevent join-multiplication of totals.
 */
export async function getYearlyFinancialAggregates(financialYears = null) {
  let payWhere = '';
  let expWhere = '';
  const payParams = [];
  const expParams = [];

  if (Array.isArray(financialYears) && financialYears.length > 0) {
    const placeholders = financialYears.map(() => '?').join(', ');
    payWhere = `WHERE (${FY_EXPR_PAYMENT}) IN (${placeholders})`;
    expWhere = `WHERE e.financial_year IN (${placeholders})`;
    payParams.push(...financialYears);
    expParams.push(...financialYears);
  }

  const [maintenanceRows] = await pool.query(
    `SELECT
       ${FY_EXPR_PAYMENT} AS financial_year,
       COALESCE(SUM(mp.amount_paid), 0.00) AS total_maintenance_collected
     FROM maintenance_payments mp
     ${payWhere}
     GROUP BY financial_year
     ORDER BY financial_year ASC`,
    payParams
  );

  const [expenseRows] = await pool.query(
    `SELECT
       e.financial_year,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_recorded_expenses
     FROM expenses e
     ${expWhere}
     GROUP BY e.financial_year
     ORDER BY e.financial_year ASC`,
    expParams
  );

  return { maintenanceRows, expenseRows };
}

function buildPayConditions({ financialYear, startDate, endDate, month, wing, paymentStatus }) {
  const cond = [];
  const params = [];
  if (financialYear) {
    cond.push(`(${FY_EXPR_PAYMENT}) = ?`);
    params.push(financialYear);
  }
  if (startDate) {
    cond.push('DATE(mp.payment_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    cond.push('DATE(mp.payment_date) <= ?');
    params.push(endDate);
  }
  if (month) {
    cond.push('MONTH(mp.payment_date) = ?');
    params.push(Number(month));
  }
  if (wing) {
    cond.push('fl.wing = ?');
    params.push(wing);
  }
  if (paymentStatus) {
    cond.push('md.status = ?');
    params.push(paymentStatus);
  }
  return {
    whereSql: cond.length ? `WHERE ${cond.join(' AND ')}` : '',
    params,
  };
}

export async function getIncomeReportRows(filters, { limit = 50, offset = 0 } = {}) {
  const { whereSql, params } = buildPayConditions(filters);
  const joinSql = `
    INNER JOIN maintenance_dues md ON mp.due_id = md.id
    INNER JOIN families fam ON mp.family_id = fam.id
    INNER JOIN flats fl ON md.flat_id = fl.id
  `;

  const [rows] = await pool.query(
    `SELECT
       mp.id,
       mp.payment_date,
       mp.amount_paid,
       mp.payment_mode,
       mp.reference_number,
       mp.is_late_payment,
       mp.late_fee_included,
       md.billing_year,
       md.billing_month,
       md.financial_year,
       fl.wing,
       fl.flat_number,
       fam.head_name
     FROM maintenance_payments mp
     ${joinSql}
     ${whereSql}
     ORDER BY mp.payment_date DESC, mp.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(mp.amount_paid), 0.00) AS total_amount
     FROM maintenance_payments mp ${joinSql} ${whereSql}`,
    params
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
    totalAmount: Number(countRow?.total_amount || 0),
  };
}

export async function getExpenseReportRows(filters, { limit = 50, offset = 0 } = {}) {
  const cond = [];
  const params = [];
  if (filters.financialYear) {
    cond.push('e.financial_year = ?');
    params.push(filters.financialYear);
  }
  if (filters.startDate) {
    cond.push('e.payment_date >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    cond.push('e.payment_date <= ?');
    params.push(filters.endDate);
  }
  if (filters.month) {
    cond.push('e.expense_month = ?');
    params.push(Number(filters.month));
  }
  if (filters.categoryId) {
    cond.push('e.category_id = ?');
    params.push(Number(filters.categoryId));
  }

  const whereSql = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const joinSql = `
    INNER JOIN expense_requests er ON e.expense_request_id = er.id
    INNER JOIN expense_categories ec ON e.category_id = ec.id
    LEFT JOIN vendors v ON e.vendor_id = v.id
  `;

  const [rows] = await pool.query(
    `SELECT
       e.id,
       e.payment_date,
       e.amount_paid,
       e.payment_mode,
       e.payment_reference,
       e.financial_year,
       er.request_number,
       er.title,
       er.status AS request_status,
       ec.name AS category_name,
       COALESCE(v.name, 'Direct / Unassigned') AS vendor_name
     FROM expenses e
     ${joinSql}
     ${whereSql}
     ORDER BY e.payment_date DESC, e.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e ${joinSql} ${whereSql}`,
    params
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
    totalAmount: Number(countRow?.total_amount || 0),
  };
}

export async function getMaintenanceDueReportRows(
  filters,
  { outstandingOnly = false, limit = 50, offset = 0 } = {}
) {
  const cond = [];
  const params = [];
  if (filters.financialYear) {
    cond.push('md.financial_year = ?');
    params.push(filters.financialYear);
  }
  if (filters.startDate) {
    cond.push('md.due_date >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    cond.push('md.due_date <= ?');
    params.push(filters.endDate);
  }
  if (filters.month) {
    cond.push('md.billing_month = ?');
    params.push(Number(filters.month));
  }
  if (filters.wing) {
    cond.push('fl.wing = ?');
    params.push(filters.wing);
  }
  if (filters.paymentStatus) {
    cond.push('md.status = ?');
    params.push(filters.paymentStatus);
  }
  if (outstandingOnly) {
    cond.push('md.outstanding_amount > 0');
  }

  const whereSql = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const joinSql = `
    INNER JOIN families fam ON md.family_id = fam.id
    INNER JOIN flats fl ON md.flat_id = fl.id
  `;

  const [rows] = await pool.query(
    `SELECT
       md.id,
       md.billing_year,
       md.billing_month,
       md.financial_year,
       md.due_date,
       md.base_amount,
       md.late_fee,
       md.total_due,
       md.paid_amount,
       md.outstanding_amount,
       md.status,
       fl.wing,
       fl.flat_number,
       fam.head_name
     FROM maintenance_dues md
     ${joinSql}
     ${whereSql}
     ORDER BY md.billing_year DESC, md.billing_month DESC, fl.wing ASC, fl.flat_number ASC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(md.total_due), 0.00) AS total_due,
       COALESCE(SUM(md.paid_amount), 0.00) AS total_paid,
       COALESCE(SUM(md.outstanding_amount), 0.00) AS total_outstanding
     FROM maintenance_dues md ${joinSql} ${whereSql}`,
    params
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
    totalDue: Number(countRow?.total_due || 0),
    totalPaid: Number(countRow?.total_paid || 0),
    totalOutstanding: Number(countRow?.total_outstanding || 0),
  };
}
