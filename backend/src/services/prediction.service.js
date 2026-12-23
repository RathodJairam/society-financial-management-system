import crypto from 'node:crypto';
import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  getCategoryObservationStats,
  getCompletedPredictionsWithActuals,
  getExpensesForQualityCheck,
  getLatestModelEvaluations,
  getLatestPredictionRunId,
  getMonthlyCategoryAggregates,
  getMonthlyExpenseAggregates,
  getPredictionRowsByRunId,
  getPredictionRunHistory,
  insertModelEvaluationRows,
  insertPredictionRows,
} from '../models/prediction.model.js';
import { callAiEvaluate, callAiPredict } from './aiClient.service.js';
import { ApiError } from '../utils/ApiError.js';
import { getFinancialYear } from '../utils/financialYear.js';
import { getCachedValue, invalidateCacheByPrefix, setCachedValue } from '../utils/memoryCache.js';

const MIN_MONTHS_BASELINE = 3;
const MIN_MONTHS_ML = 12;
const MIN_MONTHS_SEASONAL = 24;

function formatPeriod(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function buildContinuousTimeline(startYear, startMonth, endYear, endMonth) {
  const periods = [];
  let y = startYear;
  let m = startMonth;
  while (y < endYear || (y === endYear && m <= endMonth)) {
    periods.push({
      year: y,
      month: m,
      period: formatPeriod(y, m),
      financialYear: getFinancialYear(y, m),
    });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return periods;
}

function getFinancialYearTimeline(financialYear) {
  const startYear = Number(financialYear.split('-')[0]);
  return buildContinuousTimeline(startYear, 4, startYear + 1, 3);
}

function classifySufficiency(activeMonths) {
  if (activeMonths === 0) return 'NO_DATA';
  if (activeMonths < MIN_MONTHS_BASELINE) return 'INSUFFICIENT';
  if (activeMonths < MIN_MONTHS_ML) return 'BASELINE_ONLY';
  if (activeMonths < MIN_MONTHS_SEASONAL) return 'SUFFICIENT_LINEAR';
  return 'SUFFICIENT_SEASONAL';
}

function detectUnusuallyLargeExpenses(expenses) {
  if (expenses.length < 4) return [];
  const amounts = expenses.map((e) => Number(e.amount_paid)).sort((a, b) => a - b);
  const mid = Math.floor(amounts.length / 2);
  const median = amounts.length % 2 === 0 ? (amounts[mid - 1] + amounts[mid]) / 2 : amounts[mid];
  if (median <= 0) return [];

  // Flag transactions >= 2.5x the overall median for human review (never auto-normalized).
  const threshold = Number((median * 2.5).toFixed(2));
  return expenses
    .filter((e) => Number(e.amount_paid) >= threshold)
    .map((e) => ({
      expenseId: Number(e.id),
      categoryId: Number(e.category_id),
      categoryName: e.category_name,
      period: formatPeriod(Number(e.expense_year), Number(e.expense_month)),
      financialYear: e.financial_year,
      amountPaid: Number(e.amount_paid),
      medianAmount: Number(median.toFixed(2)),
      flagReason: 'Amount is at least 2.5x the overall recorded median (flagged for review, not normalized).',
    }));
}

function detectDatePeriodMismatches(expenses) {
  const mismatches = [];
  for (const e of expenses) {
    const dt = e.payment_date instanceof Date ? e.payment_date : new Date(e.payment_date);
    if (Number.isNaN(dt.getTime())) continue;
    const payYear = dt.getFullYear();
    const payMonth = dt.getMonth() + 1;
    const expectedFy = getFinancialYear(Number(e.expense_year), Number(e.expense_month));
    if (payYear !== Number(e.expense_year) || payMonth !== Number(e.expense_month) || expectedFy !== e.financial_year) {
      mismatches.push({
        expenseId: Number(e.id),
        paymentDate: `${payYear}-${String(payMonth).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`,
        storedYear: Number(e.expense_year),
        storedMonth: Number(e.expense_month),
        storedFinancialYear: e.financial_year,
        expectedFinancialYear: expectedFy,
      });
    }
  }
  return mismatches;
}

/**
 * Computes monthly historical expense series with explicit missing-month detection.
 * Missing months are returned with `dataStatus: 'MISSING'` and `totalAmount: null`
 * so they are never silently conflated with confirmed zero-expense months.
 */
export async function getHistoricalMonthlyReport(filters = {}) {
  const [monthlyRows, categoryRows] = await Promise.all([
    getMonthlyExpenseAggregates(filters),
    getMonthlyCategoryAggregates(filters),
  ]);

  const byPeriod = new Map();
  for (const row of monthlyRows) {
    const period = formatPeriod(Number(row.expense_year), Number(row.expense_month));
    byPeriod.set(period, {
      year: Number(row.expense_year),
      month: Number(row.expense_month),
      period,
      financialYear: row.financial_year,
      transactionCount: Number(row.transaction_count),
      totalAmount: Number(row.total_amount),
      dataStatus: 'RECORDED',
      categories: [],
    });
  }

  for (const row of categoryRows) {
    const period = formatPeriod(Number(row.expense_year), Number(row.expense_month));
    const entry = byPeriod.get(period);
    if (entry) {
      entry.categories.push({
        categoryId: Number(row.category_id),
        categoryName: row.category_name,
        transactionCount: Number(row.transaction_count),
        totalAmount: Number(row.total_amount),
      });
    }
  }

  let timeline = [];
  if (filters.financialYear) {
    timeline = getFinancialYearTimeline(filters.financialYear);
  } else if (monthlyRows.length > 0) {
    const first = monthlyRows[0];
    const last = monthlyRows[monthlyRows.length - 1];
    timeline = buildContinuousTimeline(
      Number(first.expense_year),
      Number(first.expense_month),
      Number(last.expense_year),
      Number(last.expense_month)
    );
  }

  const series = timeline.map((slot) => {
    if (byPeriod.has(slot.period)) {
      return byPeriod.get(slot.period);
    }
    return {
      year: slot.year,
      month: slot.month,
      period: slot.period,
      financialYear: slot.financialYear,
      transactionCount: 0,
      totalAmount: null,
      dataStatus: 'MISSING',
      categories: [],
    };
  });

  const recordedMonths = series.filter((s) => s.dataStatus === 'RECORDED').length;
  const missingMonths = series.filter((s) => s.dataStatus === 'MISSING').length;
  const totalAmount = Number(
    monthlyRows.reduce((sum, r) => sum + Number(r.total_amount), 0).toFixed(2)
  );
  const totalTransactions = monthlyRows.reduce((sum, r) => sum + Number(r.transaction_count), 0);

  return {
    sourceTable: 'expenses',
    dataScope: 'ACTUAL_RECORDED_ONLY',
    filters: {
      financialYear: filters.financialYear || null,
      startDate: filters.startDate || null,
      endDate: filters.endDate || null,
      categoryId: filters.categoryId ? Number(filters.categoryId) : null,
    },
    totals: {
      totalTransactions,
      totalAmount,
      spanMonths: series.length,
      recordedMonths,
      missingMonths,
    },
    series,
  };
}

/**
 * Reusable data-quality assessment over the authoritative `expenses` table.
 */
export async function getExpenseDataQualitySummary() {
  const [expenses, monthlyRows, categoryStats] = await Promise.all([
    getExpensesForQualityCheck(),
    getMonthlyExpenseAggregates(),
    getCategoryObservationStats(),
  ]);

  const totalTransactions = expenses.length;
  const totalAmount = Number(
    expenses.reduce((sum, e) => sum + Number(e.amount_paid), 0).toFixed(2)
  );

  let earliestPeriod = null;
  let latestPeriod = null;
  let spanMonths = 0;
  const missingMonths = [];

  if (monthlyRows.length > 0) {
    const first = monthlyRows[0];
    const last = monthlyRows[monthlyRows.length - 1];
    earliestPeriod = formatPeriod(Number(first.expense_year), Number(first.expense_month));
    latestPeriod = formatPeriod(Number(last.expense_year), Number(last.expense_month));
    const presentSet = new Set(
      monthlyRows.map((r) => formatPeriod(Number(r.expense_year), Number(r.expense_month)))
    );
    const timeline = buildContinuousTimeline(
      Number(first.expense_year),
      Number(first.expense_month),
      Number(last.expense_year),
      Number(last.expense_month)
    );
    spanMonths = timeline.length;
    for (const slot of timeline) {
      if (!presentSet.has(slot.period)) {
        missingMonths.push(slot.period);
      }
    }
  }

  const recordedMonths = monthlyRows.length;
  const categories = categoryStats.map((c) => {
    const activeMonths = Number(c.active_months);
    return {
      categoryId: Number(c.category_id),
      categoryName: c.category_name,
      isActive: Boolean(c.is_active),
      transactionCount: Number(c.transaction_count),
      activeMonths,
      totalAmount: Number(c.total_amount),
      avgTransactionAmount: Number(c.avg_transaction_amount),
      maxTransactionAmount: Number(c.max_transaction_amount),
      sufficiencyStatus: classifySufficiency(activeMonths),
    };
  });

  const insufficientCategories = categories
    .filter((c) => c.sufficiencyStatus === 'NO_DATA' || c.sufficiencyStatus === 'INSUFFICIENT')
    .map((c) => ({ categoryId: c.categoryId, categoryName: c.categoryName, activeMonths: c.activeMonths }));

  const unusuallyLargeExpenses = detectUnusuallyLargeExpenses(expenses);
  const datePeriodMismatches = detectDatePeriodMismatches(expenses);

  const uniqueRequestIds = new Set(expenses.map((e) => Number(e.expense_request_id)));
  const duplicateRequestLinks = totalTransactions - uniqueRequestIds.size;

  const overallSufficiency = classifySufficiency(recordedMonths);
  const recommendations = [];
  if (recordedMonths < MIN_MONTHS_ML) {
    recommendations.push(
      `Only ${recordedMonths} month(s) of recorded expenses exist. Record at least ${MIN_MONTHS_ML} continuous monthly observations before relying on linear ML models.`
    );
  }
  if (missingMonths.length > 0) {
    recommendations.push(
      `${missingMonths.length} missing month(s) exist between ${earliestPeriod} and ${latestPeriod}. Missing months are flagged separately from zero-expense months.`
    );
  }
  if (unusuallyLargeExpenses.length > 0) {
    recommendations.push(
      `${unusuallyLargeExpenses.length} unusually large expense(s) flagged for review. No automatic normalization was applied.`
    );
  }
  if (datePeriodMismatches.length > 0) {
    recommendations.push(
      `${datePeriodMismatches.length} expense record(s) have payment_date differing from stored expense_year/expense_month.`
    );
  }

  return {
    sourceTable: 'expenses',
    dataScope: 'ACTUAL_RECORDED_ONLY',
    overview: {
      totalTransactions,
      totalAmount,
      earliestPeriod,
      latestPeriod,
      spanMonths,
      recordedMonths,
      missingMonthsCount: missingMonths.length,
      duplicateRequestLinks,
      overallSufficiency,
      thresholds: {
        minMonthsBaseline: MIN_MONTHS_BASELINE,
        minMonthsLinearMl: MIN_MONTHS_ML,
        minMonthsSeasonalMl: MIN_MONTHS_SEASONAL,
      },
    },
    missingMonths,
    categories,
    insufficientCategories,
    unusuallyLargeExpenses,
    datePeriodMismatches,
    recommendations,
  };
}

function buildRowsToPersist(aiPayload, runId) {
  const rows = [];
  const seen = new Set();

  const pushUnique = (row) => {
    const key = `${row.categoryId === null ? 'TOTAL' : row.categoryId}:${row.targetYear}-${row.targetMonth}`;
    if (seen.has(key)) {
      throw new ApiError(502, `Duplicate forecast target detected in AI response: ${key}`);
    }
    seen.add(key);
    rows.push(row);
  };

  const globalNotes = (aiPayload.warnings || []).join(' ').slice(0, 255) || null;

  for (const pt of aiPayload.monthly_totals || []) {
    if (pt.predicted_amount === null || pt.predicted_amount === undefined) continue;
    pushUnique({
      runId,
      categoryId: null,
      targetYear: pt.target_year,
      targetMonth: pt.target_month,
      financialYear: pt.financial_year,
      horizonMonths: aiPayload.horizon_months,
      predictedAmount: Number(pt.predicted_amount),
      historicalAvgAmount: aiPayload.total_historical_average ?? null,
      confidenceLower: pt.confidence_lower ?? null,
      confidenceUpper: pt.confidence_upper ?? null,
      modelName: aiPayload.total_model_name || 'UNKNOWN',
      modelVersion: aiPayload.model_version || 'v1.0',
      dataPointsUsed: Number(aiPayload.total_observations_used || 0),
      confidenceLevel: aiPayload.total_confidence_level || 'INSUFFICIENT',
      notes: globalNotes,
    });
  }

  for (const cat of aiPayload.categories || []) {
    const catNotes = (cat.warnings || []).join(' ').slice(0, 255) || null;
    for (const pt of cat.monthly_forecasts || []) {
      if (pt.predicted_amount === null || pt.predicted_amount === undefined) continue;
      pushUnique({
        runId,
        categoryId: Number(cat.category_id),
        targetYear: pt.target_year,
        targetMonth: pt.target_month,
        financialYear: pt.financial_year,
        horizonMonths: aiPayload.horizon_months,
        predictedAmount: Number(pt.predicted_amount),
        historicalAvgAmount: cat.historical_average ?? null,
        confidenceLower: pt.confidence_lower ?? null,
        confidenceUpper: pt.confidence_upper ?? null,
        modelName: cat.model_name || 'UNKNOWN',
        modelVersion: cat.model_version || aiPayload.model_version || 'v1.0',
        dataPointsUsed: Number(cat.observations_used || 0),
        confidenceLevel: cat.confidence_level || 'INSUFFICIENT',
        notes: catNotes,
      });
    }
  }

  return rows;
}

/**
 * Generates an ACTUAL-only expense forecast by calling FastAPI and persisting valid runs transactionally.
 * Never persists DEMO_TEST or INSUFFICIENT forecasts.
 */
export async function generateActualPrediction({
  horizonMonths,
  userId,
  ipAddress = null,
  aiClient = callAiPredict,
  dbPool = pool,
  loadRecords = getMonthlyCategoryAggregates,
  saveRows = insertPredictionRows,
  writeAudit = createAuditLog,
}) {
  const rawMonthly = await loadRecords();
  const records = rawMonthly.map((r) => ({
    expense_year: Number(r.expense_year),
    expense_month: Number(r.expense_month),
    category_id: Number(r.category_id),
    category_name: r.category_name,
    amount_paid: Number(r.total_amount),
    transaction_count: Number(r.transaction_count),
  }));

  const aiPayload = await aiClient({
    records,
    horizonMonths,
    dataSource: 'ACTUAL',
  });

  // Never persist non-ACTUAL or INSUFFICIENT/empty forecasts
  if (aiPayload.data_source !== 'ACTUAL') {
    throw new ApiError(502, 'Refusing to persist non-ACTUAL prediction payload');
  }

  const runId = crypto.randomUUID();
  const rowsToSave =
    aiPayload.total_confidence_level === 'INSUFFICIENT' ? [] : buildRowsToPersist(aiPayload, runId);

  if (rowsToSave.length === 0) {
    return {
      persisted: false,
      runId: null,
      dataSource: 'ACTUAL',
      horizonMonths: aiPayload.horizon_months,
      modelName: aiPayload.total_model_name,
      modelVersion: aiPayload.model_version,
      confidenceLevel: aiPayload.total_confidence_level,
      dataPointsUsed: Number(aiPayload.total_observations_used || 0),
      historicalAverage: aiPayload.total_historical_average ?? null,
      totalPredictedExpense: null,
      expectedChangePercent: null,
      reconciledWithCategories: false,
      intervalNote: aiPayload.interval_note,
      monthlyTotals: [],
      categories: aiPayload.categories,
      warnings: aiPayload.warnings || [],
      limitations: aiPayload.limitations || [],
      explanation: aiPayload.explanation || null,
      modelComparison: aiPayload.model_comparison || null,
    };
  }

  const evalRowsToSave = Array.isArray(aiPayload.model_comparison?.models)
    ? aiPayload.model_comparison.models.map((m) => ({
        runId,
        modelName: m.model_name,
        modelVersion: aiPayload.model_version,
        categoryId: null,
        mae: m.mae ?? null,
        rmse: m.rmse ?? null,
        mape: m.mape ?? null,
        trainMonths: Number(aiPayload.total_observations_used || 0),
        testMonths: Number(m.windows_evaluated || 0),
        isBaseline: Boolean(m.is_baseline),
        notes: m.is_selected ? aiPayload.model_comparison.selection_reason : null,
      }))
    : [];

  const connection = await dbPool.getConnection();
  try {
    await connection.beginTransaction();
    await saveRows(rowsToSave, connection);
    if (evalRowsToSave.length > 0) {
      await insertModelEvaluationRows(evalRowsToSave, connection);
    }
    await writeAudit(
      {
        userId,
        action: 'GENERATE_PREDICTION',
        entityType: 'expense_predictions',
        entityId: 0,
        oldValues: null,
        newValues: {
          runId,
          horizonMonths,
          modelName: aiPayload.total_model_name,
          modelVersion: aiPayload.model_version,
          confidenceLevel: aiPayload.total_confidence_level,
          dataPointsUsed: aiPayload.total_observations_used,
          rowsSaved: rowsToSave.length,
        },
        ipAddress,
      },
      connection
    );
    await connection.commit();
    invalidateCacheByPrefix('predictions:');
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  return {
    persisted: true,
    runId,
    dataSource: 'ACTUAL',
    horizonMonths: aiPayload.horizon_months,
    modelName: aiPayload.total_model_name,
    modelVersion: aiPayload.model_version,
    confidenceLevel: aiPayload.total_confidence_level,
    dataPointsUsed: Number(aiPayload.total_observations_used || 0),
    historicalAverage: aiPayload.total_historical_average ?? null,
    totalPredictedExpense: aiPayload.total_horizon_forecast ?? null,
    expectedChangePercent: aiPayload.total_expected_change_percent ?? null,
    reconciledWithCategories: Boolean(aiPayload.reconciled_with_categories),
    intervalNote: aiPayload.interval_note,
    monthlyTotals: aiPayload.monthly_totals,
    categories: aiPayload.categories,
    warnings: aiPayload.warnings || [],
    limitations: aiPayload.limitations || [],
    explanation: aiPayload.explanation || null,
    modelComparison: aiPayload.model_comparison || null,
  };
}

/**
 * Formats a persisted run's rows into a structured API response.
 */
function formatPersistedRun(rows) {
  const totalRows = rows.filter((r) => r.category_id === null);
  const categoryRows = rows.filter((r) => r.category_id !== null);
  const header = totalRows[0] || rows[0];

  const monthlyTotals = totalRows.map((r) => ({
    targetYear: Number(r.target_year),
    targetMonth: Number(r.target_month),
    period: formatPeriod(Number(r.target_year), Number(r.target_month)),
    financialYear: r.financial_year,
    predictedAmount: Number(r.predicted_amount),
    confidenceLower: r.confidence_lower !== null ? Number(r.confidence_lower) : null,
    confidenceUpper: r.confidence_upper !== null ? Number(r.confidence_upper) : null,
  }));

  const catMap = new Map();
  for (const r of categoryRows) {
    const cid = Number(r.category_id);
    if (!catMap.has(cid)) {
      catMap.set(cid, {
        categoryId: cid,
        categoryName: r.category_name || `Category ${cid}`,
        modelName: r.model_name,
        modelVersion: r.model_version,
        confidenceLevel: r.confidence_level,
        dataPointsUsed: Number(r.data_points_used),
        historicalAverage: r.historical_avg_amount !== null ? Number(r.historical_avg_amount) : null,
        horizonTotal: 0,
        notes: r.notes || null,
        monthlyForecasts: [],
      });
    }
    const entry = catMap.get(cid);
    entry.horizonTotal = Number((entry.horizonTotal + Number(r.predicted_amount)).toFixed(2));
    entry.monthlyForecasts.push({
      targetYear: Number(r.target_year),
      targetMonth: Number(r.target_month),
      period: formatPeriod(Number(r.target_year), Number(r.target_month)),
      financialYear: r.financial_year,
      predictedAmount: Number(r.predicted_amount),
      confidenceLower: r.confidence_lower !== null ? Number(r.confidence_lower) : null,
      confidenceUpper: r.confidence_upper !== null ? Number(r.confidence_upper) : null,
    });
  }

  const totalPredictedExpense = Number(
    monthlyTotals.reduce((sum, pt) => sum + pt.predictedAmount, 0).toFixed(2)
  );

  return {
    runId: header.run_id,
    generatedAt: header.generated_at,
    horizonMonths: Number(header.horizon_months),
    modelName: header.model_name,
    modelVersion: header.model_version,
    confidenceLevel: header.confidence_level,
    dataPointsUsed: Number(header.data_points_used),
    historicalAverage: header.historical_avg_amount !== null ? Number(header.historical_avg_amount) : null,
    totalPredictedExpense,
    notes: header.notes || null,
    monthlyTotals,
    categories: Array.from(catMap.values()),
  };
}

export async function getLatestPrediction(horizonMonths) {
  const runId = await getLatestPredictionRunId(horizonMonths);
  if (!runId) {
    return null;
  }
  const rows = await getPredictionRowsByRunId(runId);
  if (!rows.length) {
    return null;
  }
  return formatPersistedRun(rows);
}

export async function getPredictionHistory({ page = 1, limit = 20 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;

  const { rows, total } = await getPredictionRunHistory({ limit: safeLimit, offset });
  return {
    runs: rows.map((r) => ({
      runId: r.run_id,
      generatedAt: r.generated_at,
      horizonMonths: Number(r.horizon_months),
      modelName: r.model_name,
      modelVersion: r.model_version,
      confidenceLevel: r.confidence_level,
      dataPointsUsed: Number(r.data_points_used),
      totalPredictedExpense: Number(r.total_predicted_amount || 0),
      categoryCount: Number(r.category_count || 0),
      firstTargetPeriod: r.first_target_period,
      lastTargetPeriod: r.last_target_period,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 0,
    },
  };
}

/**
 * Returns ML model comparison metrics from persisted evaluations or live FastAPI /evaluate.
 */
export async function getModelComparison({ runId = null, deps = {} } = {}) {
  const useCache = Object.keys(deps).length === 0;
  const cacheKey = `predictions:model-comparison:${runId || 'latest'}`;
  if (useCache) {
    const cached = getCachedValue(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const fetchPersisted = deps.getLatestModelEvaluations || getLatestModelEvaluations;
  const persisted = await fetchPersisted(runId);

  if (persisted.rows.length > 0) {
    const selectedRow = persisted.rows.find((r) => Boolean(r.notes)) || persisted.rows[0];
    const response = {
      source: 'PERSISTED_RUN',
      runId: persisted.runId,
      status: 'AVAILABLE',
      selectedModel: selectedRow.model_name,
      selectionReason: selectedRow.notes || `Lowest MAE (₹${Number(selectedRow.mae || 0).toLocaleString('en-IN')})`,
      models: persisted.rows.map((r) => ({
        modelName: r.model_name,
        modelVersion: r.model_version,
        mae: r.mae !== null ? Number(r.mae) : null,
        rmse: r.rmse !== null ? Number(r.rmse) : null,
        mape: r.mape !== null ? Number(r.mape) : null,
        trainMonths: Number(r.train_months || 0),
        testMonths: Number(r.test_months || 0),
        isBaseline: Boolean(r.is_baseline),
        isSelected: r.model_name === selectedRow.model_name,
        evaluatedAt: r.evaluated_at,
      })),
    };
    if (useCache) {
      setCachedValue(cacheKey, response, 60000);
    }
    return response;
  }

  // Fallback to live evaluation on actual historical expenses
  const fetchExpenses = deps.getExpensesForQualityCheck || getExpensesForQualityCheck;
  const aiEvaluate = deps.callAiEvaluate || callAiEvaluate;
  const expenses = await fetchExpenses();
  const records = expenses.map((e) => ({
    expense_year: Number(e.expense_year),
    expense_month: Number(e.expense_month),
    category_id: Number(e.category_id),
    category_name: e.category_name,
    amount_paid: Number(e.amount_paid),
  }));

  if (records.length === 0) {
    return {
      source: 'LIVE_EVALUATION',
      runId: null,
      status: 'INSUFFICIENT_DATA',
      selectedModel: 'NONE',
      selectionReason: 'No recorded expenses exist yet for model evaluation.',
      models: [],
    };
  }

  const evalRes = await aiEvaluate({ records, dataSource: 'ACTUAL' });
  const response = {
    source: 'LIVE_EVALUATION',
    runId: null,
    status: evalRes.selected_model === 'NONE' ? 'INSUFFICIENT_DATA' : 'AVAILABLE',
    selectedModel: evalRes.selected_model,
    selectionReason: evalRes.selection_reason,
    validationMethod: evalRes.validation_method,
    totalRecordedMonths: Number(evalRes.total_recorded_months || 0),
    models: (evalRes.models || []).map((m) => ({
      modelName: m.model_name,
      modelVersion: 'v2.0',
      mae: m.mae,
      rmse: m.rmse,
      mape: m.mape,
      smape: m.smape ?? null,
      wape: m.wape ?? null,
      trainMonths: Number(evalRes.train_observations_initial || 0),
      testMonths: Number(m.windows_evaluated || 0),
      trainingPeriod: m.training_period || null,
      evaluationPeriod: m.evaluation_period || null,
      isBaseline: Boolean(m.is_baseline),
      isSelected: Boolean(m.is_selected),
    })),
    warnings: evalRes.warnings || [],
  };
  if (useCache) {
    setCachedValue(cacheKey, response, 60000);
  }
  return response;
}

/**
 * Compares completed persisted predictions against finalized actual expenses.
 * Never includes incomplete future periods.
 */
export async function getActualVsPredicted({ limit = 24, deps = {} } = {}) {
  const fetchCompleted = deps.getCompletedPredictionsWithActuals || getCompletedPredictionsWithActuals;
  const rows = await fetchCompleted({ limit });

  if (!rows.length) {
    return {
      status: 'INSUFFICIENT_DATA',
      message: 'No completed forecast target months exist yet to compare against finalized actual expenses.',
      summary: {
        periodsCompared: 0,
        mae: null,
        wape: null,
      },
      comparisons: [],
    };
  }

  const comparisons = rows.map((r) => {
    const predictedAmount = Number(r.predicted_amount);
    const actualAmount = Number(r.actual_amount);
    const absoluteError = Number(Math.abs(actualAmount - predictedAmount).toFixed(2));
    const percentageError =
      actualAmount > 0 ? Number(((absoluteError / actualAmount) * 100).toFixed(2)) : null;

    return {
      id: r.id,
      runId: r.run_id,
      period: formatPeriod(Number(r.target_year), Number(r.target_month)),
      financialYear: r.financial_year,
      horizonMonths: Number(r.horizon_months),
      modelName: r.model_name,
      modelVersion: r.model_version,
      confidenceLevel: r.confidence_level,
      predictedAmount,
      actualAmount,
      actualExpenseCount: Number(r.actual_expense_count || 0),
      absoluteError,
      percentageError,
      generatedAt: r.generated_at,
    };
  });

  const mae = Number(
    (comparisons.reduce((sum, c) => sum + c.absoluteError, 0) / comparisons.length).toFixed(2)
  );
  const totalActual = comparisons.reduce((sum, c) => sum + c.actualAmount, 0);
  const totalAbsError = comparisons.reduce((sum, c) => sum + c.absoluteError, 0);
  const wape = totalActual > 0 ? Number(((totalAbsError / totalActual) * 100).toFixed(2)) : null;

  return {
    status: 'AVAILABLE',
    message: `Compared ${comparisons.length} completed forecast period(s) against finalized actual expenses.`,
    summary: {
      periodsCompared: comparisons.length,
      mae,
      wape,
    },
    comparisons,
  };
}
