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
