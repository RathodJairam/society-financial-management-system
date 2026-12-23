import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeFyElapsedMonths,
  evaluateBudgetItem,
  getBudgetRiskAnalysis,
  getFinancialTrendsAnalysis,
  getRuleBasedFinancialSummary,
  hasAdequateCoverage,
} from '../src/services/intelligence.service.js';
import { validateIntelligenceQuery } from '../src/validators/intelligence.validator.js';

test('computeFyElapsedMonths handles April-March boundaries accurately', () => {
  assert.equal(computeFyElapsedMonths('2026-2027', new Date(2026, 2, 15)), 0);
  assert.equal(computeFyElapsedMonths('2026-2027', new Date(2026, 3, 10)), 1);
  assert.equal(computeFyElapsedMonths('2026-2027', new Date(2026, 11, 22)), 9);
  assert.equal(computeFyElapsedMonths('2026-2027', new Date(2027, 2, 31)), 12);
  assert.equal(computeFyElapsedMonths('2026-2027', new Date(2027, 3, 1)), 12);
});

test('1 recorded month with 8 missing months returns INSUFFICIENT_DATA and null projection', () => {
  assert.equal(hasAdequateCoverage(9, 1), false);
  const sparse = evaluateBudgetItem({
    categoryId: 2,
    categoryName: 'Security Services',
    allocatedAmount: 384000,
    spentAmount: 32000,
    elapsedMonths: 9,
    recordedMonths: 1,
    confirmedZeroMonths: 0,
  });
  assert.equal(sparse.riskStatus, 'INSUFFICIENT_DATA');
  assert.equal(sparse.projectedYearEnd, null);
  assert.equal(sparse.paceRatio, null);
  assert.equal(sparse.missingMonths, 8);
  assert.equal(sparse.recordedMonths, 1);
  assert.equal(sparse.confirmedZeroMonths, 0);
  assert.match(sparse.explanation, /not treated as ₹0/);
});

test('adequate coverage classifies ON_TRACK, WATCH, AT_RISK, EXCEEDED, and zero budget', () => {
  assert.equal(hasAdequateCoverage(6, 6), true);

  const onTrack = evaluateBudgetItem({
    categoryId: 1, categoryName: 'Power', allocatedAmount: 120000, spentAmount: 40000,
    elapsedMonths: 6, recordedMonths: 6,
  });
  assert.equal(onTrack.riskStatus, 'ON_TRACK');
  assert.ok(onTrack.paceRatio < 0.9);
  assert.equal(onTrack.projectedYearEnd, 80000);

  const watch = evaluateBudgetItem({
    categoryId: 2, categoryName: 'Security', allocatedAmount: 120000, spentAmount: 58000,
    elapsedMonths: 6, recordedMonths: 6,
  });
  assert.equal(watch.riskStatus, 'WATCH');

  const atRisk = evaluateBudgetItem({
    categoryId: 3, categoryName: 'Lift', allocatedAmount: 120000, spentAmount: 80000,
    elapsedMonths: 6, recordedMonths: 6,
  });
  assert.equal(atRisk.riskStatus, 'AT_RISK');
  assert.equal(atRisk.projectedYearEnd, 160000);

  // Observed overspending is EXCEEDED even if coverage is sparse
  const exceededSparse = evaluateBudgetItem({
    categoryId: 4, categoryName: 'Repairs', allocatedAmount: 50000, spentAmount: 65000,
    elapsedMonths: 9, recordedMonths: 1,
  });
  assert.equal(exceededSparse.riskStatus, 'EXCEEDED');

  // Genuine confirmed zero-spend months
  const zeroConfirmed = evaluateBudgetItem({
    categoryId: 5, categoryName: 'Zero', allocatedAmount: 0, spentAmount: 0,
    elapsedMonths: 6, recordedMonths: 0, confirmedZeroMonths: 6,
  });
  assert.equal(zeroConfirmed.riskStatus, 'ON_TRACK');
  assert.equal(zeroConfirmed.confirmedZeroMonths, 6);
  assert.equal(zeroConfirmed.missingMonths, 0);
});

test('getBudgetRiskAnalysis handles empty datasets without double-counting', async () => {
  const res = await getBudgetRiskAnalysis('2026-2027', new Date(2026, 11, 22), {
    getBudgetsForFy: async () => [],
    getCategoryExpensesForFy: async () => [],
    getMonthlyExpensesForFy: async () => [],
  });
  assert.equal(res.hasBudgets, false);
  assert.equal(res.overall.allocatedAmount, 0);
  assert.equal(res.categories.length, 0);
});

test('incomplete YoY comparisons return INSUFFICIENT_DATA instead of misleading DECREASING', async () => {
  const trends = await getFinancialTrendsAnalysis('2026-2027', {
    getMonthlyExpensesForFy: async () => [{ expense_year: 2026, expense_month: 4, transaction_count: 1, total_amount: 32000 }],
    getYearlyExpenseTotals: async () => [
      { financial_year: '2025-2026', transaction_count: 1, recorded_months: 1, total_amount: 162000 },
      { financial_year: '2026-2027', transaction_count: 1, recorded_months: 1, total_amount: 32000 },
    ],
    getCategoryExpensesForFy: async () => [
      { category_id: 2, category_name: 'Security Services', transaction_count: 1, active_months: 1, spent_amount: 32000 },
    ],
  });

  assert.equal(trends.yoyTrendDirection, 'INSUFFICIENT_DATA');
  assert.equal(trends.yearlyComparison[1].isComparable, false);
  assert.equal(trends.yearlyComparison[1].yoyChangePercent, null);
});

test('comparable YoY (both >= 6 months, diff <= 2) computes real trend direction', async () => {
  const trends = await getFinancialTrendsAnalysis('2026-2027', {
    getMonthlyExpensesForFy: async () => [],
    getYearlyExpenseTotals: async () => [
      { financial_year: '2025-2026', transaction_count: 12, recorded_months: 12, total_amount: 100000 },
      { financial_year: '2026-2027', transaction_count: 11, recorded_months: 11, total_amount: 120000 },
    ],
    getCategoryExpensesForFy: async () => [],
  });

  assert.equal(trends.yoyTrendDirection, 'INCREASING');
  assert.equal(trends.yearlyComparison[1].isComparable, true);
  assert.equal(trends.yearlyComparison[1].yoyChangePercent, 20);
});

test('getRuleBasedFinancialSummary explains unavailable projections honestly', async () => {
  const summary = await getRuleBasedFinancialSummary('2026-2027', new Date(2026, 11, 22), {
    getBudgetsForFy: async () => [
      { id: 1, financial_year: '2026-2027', category_id: 2, category_name: 'Security Services', allocated_amount: 384000 },
    ],
    getCategoryExpensesForFy: async () => [
      { category_id: 2, category_name: 'Security Services', transaction_count: 1, active_months: 1, spent_amount: 32000 },
    ],
    getMonthlyExpensesForFy: async () => [
      { expense_year: 2026, expense_month: 4, transaction_count: 1, total_amount: 32000 },
    ],
    getYearlyExpenseTotals: async () => [
      { financial_year: '2025-2026', transaction_count: 1, recorded_months: 1, total_amount: 162000 },
      { financial_year: '2026-2027', transaction_count: 1, recorded_months: 1, total_amount: 32000 },
    ],
  });

  const ids = summary.insights.map((i) => i.id);
  assert.ok(ids.includes('budget-projection-insufficient'));
  assert.ok(ids.includes('yoy-insufficient-coverage'));
});

test('validateIntelligenceQuery rejects invalid financialYear', () => {
  return new Promise((resolve) => {
    validateIntelligenceQuery({ query: { financialYear: '2026-2028' } }, {}, (err) => {
      assert.equal(err.statusCode, 400);
      resolve();
    });
  });
});

import { config } from '../src/config/env.js';
import { callAiAnomalies, validateAiAnomaliesResponse } from '../src/services/aiClient.service.js';
import { getExpenseAnomalyAnalysis } from '../src/services/intelligence.service.js';

test('callAiAnomalies sends X-Internal-API-Key, handles 401/timeout/unavailable, and validates response', async () => {
  const prev = config.aiInternalApiKey;
  config.aiInternalApiKey = 'anomaly-test-secret';
  try {
    let seenKey = null;
    const valid = {
      success: true,
      data_source: 'ACTUAL',
      target_financial_year: '2026-2027',
      total_historical_analyzed: 6,
      total_in_target_fy: 1,
      anomalies_count: 0,
      overall_sufficiency: 'INSUFFICIENT_DATA',
      anomalies: [],
      category_summaries: [],
      warnings: ['Insufficient data'],
      limitations: [],
    };
    const res = await callAiAnomalies(
      { expenses: [], targetFinancialYear: '2026-2027' },
      async (_url, opts) => {
        seenKey = opts.headers['X-Internal-API-Key'];
        return { ok: true, status: 200, async json() { return valid; } };
      }
    );
    assert.equal(seenKey, 'anomaly-test-secret');
    assert.equal(res.overall_sufficiency, 'INSUFFICIENT_DATA');

    await assert.rejects(
      () => callAiAnomalies({ expenses: [] }, async () => ({ ok: false, status: 401 })),
      (err) => err.statusCode === 502
    );
    await assert.rejects(
      () => callAiAnomalies({ expenses: [] }, async () => { const e = new Error('t'); e.name = 'AbortError'; throw e; }),
      (err) => err.statusCode === 504
    );
    await assert.rejects(
      () => callAiAnomalies({ expenses: [] }, async () => { throw new Error('ECONNREFUSED'); }),
      (err) => err.statusCode === 503
    );
    assert.throws(
      () => validateAiAnomaliesResponse({ ...valid, data_source: 'DEMO_TEST' }),
      (err) => err.statusCode === 502
    );
  } finally {
    config.aiInternalApiKey = prev;
  }
});

test('getExpenseAnomalyAnalysis maps FastAPI response cleanly to camelCase', async () => {
  const out = await getExpenseAnomalyAnalysis('2026-2027', {
    getAllExpensesForAnomalyAnalysis: async () => [
      { expense_id: 6, category_id: 2, category_name: 'Security Services', amount_paid: 32000, payment_date: '2026-04-06', financial_year: '2026-2027', is_recurring: 1 },
    ],
    callAiAnomalies: async () => ({
      success: true,
      data_source: 'ACTUAL',
      target_financial_year: '2026-2027',
      total_historical_analyzed: 1,
      total_in_target_fy: 1,
      anomalies_count: 0,
      overall_sufficiency: 'INSUFFICIENT_DATA',
      anomalies: [],
      category_summaries: [
        {
          category_id: 2,
          category_name: 'Security Services',
          comparison_group: 'Security Services',
          observations_count: 1,
          sufficiency_status: 'INSUFFICIENT_DATA',
          confidence_level: 'INSUFFICIENT',
          median_amount: 32000,
          mad_amount: null,
          anomalies_detected: 0,
          note: 'Insufficient',
        },
      ],
      warnings: ['Insufficient historical observations'],
      limitations: ['Statistical deviation only'],
    }),
  });

  assert.equal(out.overallSufficiency, 'INSUFFICIENT_DATA');
  assert.equal(out.categorySummaries[0].categoryName, 'Security Services');
});

import {
  callAiMaintenanceForecast,
  validateAiMaintenanceForecastResponse,
} from '../src/services/aiClient.service.js';
import { getMaintenanceCollectionForecast } from '../src/services/intelligence.service.js';

test('callAiMaintenanceForecast sends X-Internal-API-Key and handles 401/timeout/unavailable', async () => {
  const prev = config.aiInternalApiKey;
  config.aiInternalApiKey = 'maint-test-secret';
  try {
    let seenKey = null;
    const valid = {
      success: true,
      data_source: 'ACTUAL',
      target_financial_year: '2026-2027',
      forecast_status: 'INSUFFICIENT_DATA',
      confidence_level: 'INSUFFICIENT',
      complete_periods_count: 1,
      total_periods_count: 1,
      missing_periods_count: 8,
      total_dues: 11000,
      total_collected: 7300,
      total_outstanding: 3700,
      collection_ratio: 0.6636,
      collection_rate_percent: 66.36,
      late_payment_ratio: 0.6667,
      late_payment_rate_percent: 66.67,
      estimated_next_month_collection: null,
      estimated_outstanding_recovery: null,
      assumptions: [],
      explanation: 'Insufficient complete periods.',
      evidence: {},
      warnings: [],
      limitations: [],
    };
    const res = await callAiMaintenanceForecast(
      { periods: [], targetFinancialYear: '2026-2027' },
      async (_url, opts) => {
        seenKey = opts.headers['X-Internal-API-Key'];
        return { ok: true, status: 200, async json() { return valid; } };
      }
    );
    assert.equal(seenKey, 'maint-test-secret');
    assert.equal(res.forecast_status, 'INSUFFICIENT_DATA');

    await assert.rejects(
      () => callAiMaintenanceForecast({ periods: [] }, async () => ({ ok: false, status: 401 })),
      (err) => err.statusCode === 502
    );
    await assert.rejects(
      () => callAiMaintenanceForecast({ periods: [] }, async () => { const e = new Error('t'); e.name = 'AbortError'; throw e; }),
      (err) => err.statusCode === 504
    );
    await assert.rejects(
      () => callAiMaintenanceForecast({ periods: [] }, async () => { throw new Error('ECONNREFUSED'); }),
      (err) => err.statusCode === 503
    );
    assert.throws(
      () => validateAiMaintenanceForecastResponse({ ...valid, data_source: 'DEMO_TEST' }),
      (err) => err.statusCode === 502
    );
  } finally {
    config.aiInternalApiKey = prev;
  }
});

test('getMaintenanceCollectionForecast reconciles dues and payments without double-counting', async () => {
  let capturedBody = null;
  const out = await getMaintenanceCollectionForecast('2026-2027', new Date(2026, 11, 22), {
    getMaintenancePeriodAggregates: async () => [
      { billing_year: 2026, billing_month: 4, financial_year: '2026-2027', due_date: '2026-04-10', total_due: 11000, total_collected: 7300, total_outstanding: 3700 },
    ],
    getMaintenancePaymentPeriodStats: async () => [
      { billing_year: 2026, billing_month: 4, payment_count: 3, payments_sum: 7300, late_payment_count: 2 },
    ],
    getActiveExpectedMonthlyDue: async () => 10800,
    callAiMaintenanceForecast: async (arg) => {
      capturedBody = arg;
      return {
        success: true,
        data_source: 'ACTUAL',
        target_financial_year: '2026-2027',
        forecast_status: 'INSUFFICIENT_DATA',
        confidence_level: 'INSUFFICIENT',
        complete_periods_count: 1,
        total_periods_count: 1,
        missing_periods_count: 8,
        total_dues: 11000,
        total_collected: 7300,
        total_outstanding: 3700,
        collection_ratio: 0.6636,
        collection_rate_percent: 66.36,
        late_payment_ratio: 0.6667,
        late_payment_rate_percent: 66.67,
        estimated_next_month_collection: null,
        estimated_outstanding_recovery: null,
        assumptions: [],
        explanation: 'Only 1 complete period.',
        evidence: {},
        warnings: [],
        limitations: [],
      };
    },
  });

  assert.equal(capturedBody.periods[0].is_complete_period, true);
  assert.equal(capturedBody.missingPeriodsCount, 8);
  assert.equal(out.forecastStatus, 'INSUFFICIENT_DATA');
  assert.equal(out.collectionRatePercent, 66.36);
});
