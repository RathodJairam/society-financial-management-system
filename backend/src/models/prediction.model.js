import pool from '../config/db.js';

/**
 * Fetches monthly aggregated actual recorded expenses from the authoritative `expenses` table.
 * Strictly excludes pending, approved-but-unpaid, and rejected expense_requests.
 */
export async function getMonthlyExpenseAggregates({ financialYear, startDate, endDate, categoryId } = {}) {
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
  if (categoryId) {
    conditions.push('e.category_id = ?');
    params.push(Number(categoryId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT
       e.expense_year,
       e.expense_month,
       e.financial_year,
       COUNT(*) AS transaction_count,
       ROUND(SUM(e.amount_paid), 2) AS total_amount
     FROM expenses e
     ${whereClause}
     GROUP BY e.expense_year, e.expense_month, e.financial_year
     ORDER BY e.expense_year ASC, e.expense_month ASC`,
    params
  );

  return rows;
}

/**
 * Fetches monthly aggregated expenses broken down by category.
 */
export async function getMonthlyCategoryAggregates({ financialYear, startDate, endDate, categoryId } = {}) {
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
  if (categoryId) {
    conditions.push('e.category_id = ?');
    params.push(Number(categoryId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT
       e.expense_year,
       e.expense_month,
       e.financial_year,
       e.category_id,
       c.name AS category_name,
       COUNT(*) AS transaction_count,
       ROUND(SUM(e.amount_paid), 2) AS total_amount
     FROM expenses e
     INNER JOIN expense_categories c ON c.id = e.category_id
     ${whereClause}
     GROUP BY e.expense_year, e.expense_month, e.financial_year, e.category_id, c.name
     ORDER BY e.expense_year ASC, e.expense_month ASC, e.category_id ASC`,
    params
  );

  return rows;
}

/**
 * Fetches category-level historical expense observations across all categories (including 0-data ones).
 */
export async function getCategoryObservationStats() {
  const [rows] = await pool.query(
    `SELECT
       c.id AS category_id,
       c.name AS category_name,
       c.is_active,
       COUNT(e.id) AS transaction_count,
       COUNT(DISTINCT CONCAT(e.expense_year, '-', LPAD(e.expense_month, 2, '0'))) AS active_months,
       ROUND(COALESCE(SUM(e.amount_paid), 0), 2) AS total_amount,
       ROUND(COALESCE(AVG(e.amount_paid), 0), 2) AS avg_transaction_amount,
       ROUND(COALESCE(MAX(e.amount_paid), 0), 2) AS max_transaction_amount,
       MIN(e.payment_date) AS earliest_payment_date,
       MAX(e.payment_date) AS latest_payment_date
     FROM expense_categories c
     LEFT JOIN expenses e ON e.category_id = c.id
     GROUP BY c.id, c.name, c.is_active
     ORDER BY active_months DESC, total_amount DESC, c.id ASC`
  );

  return rows;
}

/**
 * Fetches individual expense records for data-consistency and outlier flagging.
 */
export async function getExpensesForQualityCheck() {
  const [rows] = await pool.query(
    `SELECT
       e.id,
       e.expense_request_id,
       e.category_id,
       c.name AS category_name,
       e.amount_paid,
       e.payment_date,
       e.expense_year,
       e.expense_month,
       e.financial_year,
       e.is_recurring
     FROM expenses e
     INNER JOIN expense_categories c ON c.id = e.category_id
     ORDER BY e.payment_date ASC, e.id ASC`
  );

  return rows;
}

/**
 * Inserts prediction rows belonging to a single forecast run inside a transaction.
 */
export async function insertPredictionRows(rows, connection = pool) {
  if (!rows.length) return 0;

  const values = rows.map((r) => [
    r.runId,
    r.categoryId,
    r.targetYear,
    r.targetMonth,
    r.financialYear,
    r.horizonMonths,
    r.predictedAmount,
    r.historicalAvgAmount,
    r.confidenceLower,
    r.confidenceUpper,
    r.modelName,
    r.modelVersion,
    r.dataPointsUsed,
    r.confidenceLevel,
    r.notes,
  ]);

  const [result] = await connection.query(
    `INSERT INTO expense_predictions (
       run_id,
       category_id,
       target_year,
       target_month,
       financial_year,
       horizon_months,
       predicted_amount,
       historical_avg_amount,
       confidence_lower,
       confidence_upper,
       model_name,
       model_version,
       data_points_used,
       confidence_level,
       notes
     ) VALUES ?`,
    [values]
  );

  return result.affectedRows;
}

/**
 * Returns the latest persisted forecast run_id (excludes legacy seeded rows where run_id IS NULL).
 */
export async function getLatestPredictionRunId(horizonMonths) {
  const params = [];
  let horizonFilter = '';
  if (horizonMonths) {
    horizonFilter = 'AND horizon_months = ?';
    params.push(Number(horizonMonths));
  }

  const [rows] = await pool.query(
    `SELECT run_id
     FROM expense_predictions
     WHERE run_id IS NOT NULL ${horizonFilter}
     ORDER BY generated_at DESC, id DESC
     LIMIT 1`,
    params
  );

  return rows[0]?.run_id || null;
}

/**
 * Returns all rows for a given run_id joined with category names.
 */
export async function getPredictionRowsByRunId(runId) {
  const [rows] = await pool.query(
    `SELECT
       ep.id,
       ep.run_id,
       ep.category_id,
       c.name AS category_name,
       ep.target_year,
       ep.target_month,
       ep.financial_year,
       ep.horizon_months,
       ep.predicted_amount,
       ep.historical_avg_amount,
       ep.confidence_lower,
       ep.confidence_upper,
       ep.model_name,
       ep.model_version,
       ep.data_points_used,
       ep.confidence_level,
       ep.notes,
       ep.generated_at
     FROM expense_predictions ep
     LEFT JOIN expense_categories c ON c.id = ep.category_id
     WHERE ep.run_id = ?
     ORDER BY (ep.category_id IS NOT NULL) ASC, ep.category_id ASC, ep.target_year ASC, ep.target_month ASC`,
    [runId]
  );

  return rows;
}

/**
 * Returns paginated list of persisted prediction runs (excludes seeded rows where run_id IS NULL).
 */
export async function getPredictionRunHistory({ limit = 20, offset = 0 } = {}) {
  const [rows] = await pool.query(
    `SELECT
       ep.run_id,
       MIN(ep.generated_at) AS generated_at,
       MAX(ep.horizon_months) AS horizon_months,
       MAX(CASE WHEN ep.category_id IS NULL THEN ep.model_name ELSE NULL END) AS model_name,
       MAX(ep.model_version) AS model_version,
       MAX(CASE WHEN ep.category_id IS NULL THEN ep.confidence_level ELSE NULL END) AS confidence_level,
       MAX(CASE WHEN ep.category_id IS NULL THEN ep.data_points_used ELSE 0 END) AS data_points_used,
       ROUND(SUM(CASE WHEN ep.category_id IS NULL THEN ep.predicted_amount ELSE 0 END), 2) AS total_predicted_amount,
       COUNT(DISTINCT CASE WHEN ep.category_id IS NOT NULL THEN ep.category_id ELSE NULL END) AS category_count,
       MIN(CONCAT(ep.target_year, '-', LPAD(ep.target_month, 2, '0'))) AS first_target_period,
       MAX(CONCAT(ep.target_year, '-', LPAD(ep.target_month, 2, '0'))) AS last_target_period
     FROM expense_predictions ep
     WHERE ep.run_id IS NOT NULL
     GROUP BY ep.run_id
     ORDER BY generated_at DESC
     LIMIT ? OFFSET ?`,
    [Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(DISTINCT run_id) AS total FROM expense_predictions WHERE run_id IS NOT NULL`
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
  };
}

/**
 * Persists model comparison / evaluation metrics for a forecast run.
 */
export async function insertModelEvaluationRows(rows, connection = pool) {
  if (!rows.length) return 0;

  const values = rows.map((r) => [
    r.runId,
    r.modelName,
    r.modelVersion,
    r.categoryId ?? null,
    r.mae ?? null,
    r.rmse ?? null,
    r.mape ?? null,
    r.trainMonths ?? 0,
    r.testMonths ?? 0,
    r.isBaseline ? 1 : 0,
    r.notes ?? null,
  ]);

  const [result] = await connection.query(
    `INSERT INTO ai_model_evaluations (
       run_id,
       model_name,
       model_version,
       category_id,
       mae,
       rmse,
       mape,
       train_months,
       test_months,
       is_baseline,
       notes
     ) VALUES ?`,
    [values]
  );

  return result.affectedRows;
}

/**
 * Returns persisted model evaluations for the latest (or specified) run_id.
 */
export async function getLatestModelEvaluations(runId = null) {
  let targetRunId = runId;
  if (!targetRunId) {
    const [latest] = await pool.query(
      `SELECT run_id FROM ai_model_evaluations ORDER BY evaluated_at DESC, id DESC LIMIT 1`
    );
    targetRunId = latest[0]?.run_id || null;
  }
  if (!targetRunId) return { runId: null, rows: [] };

  const [rows] = await pool.query(
    `SELECT
       id,
       run_id,
       model_name,
       model_version,
       category_id,
       mae,
       rmse,
       mape,
       train_months,
       test_months,
       is_baseline,
       notes,
       evaluated_at
     FROM ai_model_evaluations
     WHERE run_id = ?
     ORDER BY mae ASC, id ASC`,
    [targetRunId]
  );

  return { runId: targetRunId, rows };
}

/**
 * Compares persisted total-level predictions (category_id IS NULL) for completed months
 * against finalized actual recorded expenses in the expenses table.
 */
export async function getCompletedPredictionsWithActuals({ limit = 24 } = {}) {
  const [rows] = await pool.query(
    `SELECT
       ep.id,
       ep.run_id,
       ep.target_year,
       ep.target_month,
       ep.financial_year,
       ep.horizon_months,
       ep.predicted_amount,
       ep.model_name,
       ep.model_version,
       ep.confidence_level,
       ep.generated_at,
       COALESCE(act.actual_amount, 0.00) AS actual_amount,
       COALESCE(act.expense_count, 0) AS actual_expense_count
     FROM expense_predictions ep
     LEFT JOIN (
       SELECT
         expense_year,
         expense_month,
         SUM(amount_paid) AS actual_amount,
         COUNT(*) AS expense_count
       FROM expenses
       GROUP BY expense_year, expense_month
     ) act
       ON act.expense_year = ep.target_year
      AND act.expense_month = ep.target_month
     WHERE ep.category_id IS NULL
       AND LAST_DAY(STR_TO_DATE(CONCAT(ep.target_year, '-', LPAD(ep.target_month, 2, '0'), '-01'), '%Y-%m-%d')) < CURDATE()
     ORDER BY ep.target_year DESC, ep.target_month DESC, ep.generated_at DESC
     LIMIT ?`,
    [Number(limit)]
  );

  return rows;
}
