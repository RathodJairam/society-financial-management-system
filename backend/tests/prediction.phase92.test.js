import test from 'node:test';
import assert from 'node:assert/strict';
import { getActualVsPredicted, getModelComparison } from '../src/services/prediction.service.js';

test('getModelComparison returns persisted evaluations when available', async () => {
  const result = await getModelComparison({
    deps: {
      getLatestModelEvaluations: async () => ({
        runId: 'run-92',
        rows: [
          {
            model_name: 'RidgeRegression',
            model_version: 'v2.0',
            mae: 1200.5,
            rmse: 1450.25,
            mape: 8.4,
            train_months: 18,
            test_months: 12,
            is_baseline: 0,
            notes: 'Lowest MAE',
            evaluated_at: '2026-12-23T06:00:00Z',
          },
          {
            model_name: 'HistoricalAverage',
            model_version: 'v2.0',
            mae: 2100.0,
            rmse: 2500.0,
            mape: 14.2,
            train_months: 18,
            test_months: 12,
            is_baseline: 1,
            notes: null,
            evaluated_at: '2026-12-23T06:00:00Z',
          },
        ],
      }),
    },
  });

  assert.equal(result.source, 'PERSISTED_RUN');
  assert.equal(result.status, 'AVAILABLE');
  assert.equal(result.selectedModel, 'RidgeRegression');
  assert.equal(result.models.length, 2);
  assert.equal(result.models[0].isSelected, true);
});

test('getModelComparison falls back to live FastAPI evaluation and handles sparse data', async () => {
  const result = await getModelComparison({
    deps: {
      getLatestModelEvaluations: async () => ({ runId: null, rows: [] }),
      getExpensesForQualityCheck: async () => [
        { expense_year: 2026, expense_month: 4, category_id: 1, category_name: 'Electricity', amount_paid: 15000 },
      ],
      callAiEvaluate: async () => ({
        success: true,
        selected_model: 'NONE',
        selection_reason: 'Insufficient data',
        validation_method: 'expanding_window',
        total_recorded_months: 1,
        train_observations_initial: 0,
        models: [],
        warnings: ['Only 1 month recorded'],
      }),
    },
  });

  assert.equal(result.source, 'LIVE_EVALUATION');
  assert.equal(result.status, 'INSUFFICIENT_DATA');
  assert.equal(result.selectedModel, 'NONE');
});

test('getActualVsPredicted computes MAE and WAPE for completed periods and handles empty state', async () => {
  const empty = await getActualVsPredicted({
    deps: { getCompletedPredictionsWithActuals: async () => [] },
  });
  assert.equal(empty.status, 'INSUFFICIENT_DATA');
  assert.equal(empty.summary.periodsCompared, 0);

  const res = await getActualVsPredicted({
    deps: {
      getCompletedPredictionsWithActuals: async () => [
        {
          id: 1,
          run_id: 'r1',
          target_year: 2026,
          target_month: 5,
          financial_year: '2026-2027',
          horizon_months: 1,
          model_name: 'HistoricalAverage',
          model_version: 'v2.0',
          confidence_level: 'LOW',
          predicted_amount: 10000,
          actual_amount: 12000,
          actual_expense_count: 2,
          generated_at: '2026-04-20T00:00:00Z',
        },
      ],
    },
  });

  assert.equal(res.status, 'AVAILABLE');
  assert.equal(res.summary.periodsCompared, 1);
  assert.equal(res.summary.mae, 2000);
  assert.equal(res.summary.wape, 16.67);
  assert.equal(res.comparisons[0].absoluteError, 2000);
  assert.equal(res.comparisons[0].percentageError, 16.67);
});
