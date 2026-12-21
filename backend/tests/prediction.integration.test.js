import assert from 'node:assert/strict';
import test from 'node:test';
import { config } from '../src/config/env.js';
import { callAiPredict, validateAiPredictResponse } from '../src/services/aiClient.service.js';
import { generateActualPrediction } from '../src/services/prediction.service.js';
import {
  validateGeneratePrediction,
  validateLatestPredictionQuery,
  validatePredictionHistoryQuery,
} from '../src/validators/prediction.validator.js';

function makeValidAiPayload(overrides = {}) {
  return {
    success: true,
    data_source: 'ACTUAL',
    model_version: 'v1.0',
    horizon_months: 3,
    total_model_name: 'HistoricalAverage',
    total_confidence_level: 'LOW',
    total_observations_used: 12,
    total_historical_average: 50000,
    total_horizon_forecast: 150000,
    total_expected_change_percent: 0,
    reconciled_with_categories: true,
    interval_note: 'Test interval',
    monthly_totals: [
      { target_year: 2026, target_month: 5, period: '2026-05', financial_year: '2026-2027', predicted_amount: 50000, confidence_lower: 45000, confidence_upper: 55000 },
      { target_year: 2026, target_month: 6, period: '2026-06', financial_year: '2026-2027', predicted_amount: 50000, confidence_lower: 45000, confidence_upper: 55000 },
      { target_year: 2026, target_month: 7, period: '2026-07', financial_year: '2026-2027', predicted_amount: 50000, confidence_lower: 45000, confidence_upper: 55000 },
    ],
    categories: [
      {
        category_id: 1,
        category_name: 'Electricity & Water',
        model_name: 'HistoricalAverage',
        model_version: 'v1.0',
        observations_used: 12,
        continuous_months: 12,
        missing_months_count: 0,
        confidence_level: 'LOW',
        sufficiency_status: 'LINEAR_EVALUATED',
        historical_average: 50000,
        horizon_total: 150000,
        expected_change_percent: 0,
        interval_note: 'Test interval',
        warnings: [],
        monthly_forecasts: [
          { target_year: 2026, target_month: 5, period: '2026-05', financial_year: '2026-2027', predicted_amount: 50000, confidence_lower: 45000, confidence_upper: 55000 },
          { target_year: 2026, target_month: 6, period: '2026-06', financial_year: '2026-2027', predicted_amount: 50000, confidence_lower: 45000, confidence_upper: 55000 },
          { target_year: 2026, target_month: 7, period: '2026-07', financial_year: '2026-2027', predicted_amount: 50000, confidence_lower: 45000, confidence_upper: 55000 },
        ],
      },
    ],
    warnings: [],
    limitations: [],
    ...overrides,
  };
}

function makeMockPool({ failInsert = false } = {}) {
  const state = { began: false, committed: false, rolledBack: false, released: false };
  return {
    state,
    async getConnection() {
      return {
        async beginTransaction() { state.began = true; },
        async commit() { state.committed = true; },
        async rollback() { state.rolledBack = true; },
        release() { state.released = true; },
        async query() {
          if (failInsert) throw new Error('Simulated DB failure');
          return [{ affectedRows: 6 }];
        },
      };
    },
  };
}

test('callAiPredict sends X-Internal-API-Key and validates response', async () => {
  const prev = config.aiInternalApiKey;
  config.aiInternalApiKey = 'unit-test-shared-secret';
  try {
    let seenHeader = null;
    const payload = makeValidAiPayload();
    const res = await callAiPredict(
      { records: [], horizonMonths: 3, dataSource: 'ACTUAL' },
      async (_url, opts) => {
        seenHeader = opts.headers['X-Internal-API-Key'];
        return { ok: true, status: 200, async json() { return payload; } };
      }
    );
    assert.equal(seenHeader, 'unit-test-shared-secret');
    assert.equal(res.horizon_months, 3);
  } finally {
    config.aiInternalApiKey = prev;
  }
});

test('callAiPredict fails closed (503) when AI_INTERNAL_API_KEY is missing', async () => {
  const prev = config.aiInternalApiKey;
  config.aiInternalApiKey = '';
  try {
    await assert.rejects(
      () => callAiPredict({ records: [], horizonMonths: 3 }),
      (err) => err.statusCode === 503
    );
  } finally {
    config.aiInternalApiKey = prev;
  }
});

test('callAiPredict maps 401 from FastAPI to 502 without leaking secret', async () => {
  const prev = config.aiInternalApiKey;
  config.aiInternalApiKey = 'unit-test-shared-secret';
  try {
    await assert.rejects(
      () => callAiPredict(
        { records: [], horizonMonths: 3 },
        async () => ({ ok: false, status: 401 })
      ),
      (err) => err.statusCode === 502 && !err.message.includes('unit-test-shared-secret')
    );
  } finally {
    config.aiInternalApiKey = prev;
  }
});

test('callAiPredict maps AbortError timeout to 504 and network error to 503', async () => {
  const prev = config.aiInternalApiKey;
  config.aiInternalApiKey = 'unit-test-shared-secret';
  try {
    await assert.rejects(
      () => callAiPredict(
        { records: [], horizonMonths: 3 },
        async () => { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
      ),
      (err) => err.statusCode === 504
    );
    await assert.rejects(
      () => callAiPredict(
        { records: [], horizonMonths: 3 },
        async () => { throw new Error('ECONNREFUSED'); }
      ),
      (err) => err.statusCode === 503
    );
  } finally {
    config.aiInternalApiKey = prev;
  }
});

test('validateAiPredictResponse rejects DEMO_TEST, wrong horizon, and malformed JSON', () => {
  assert.throws(
    () => validateAiPredictResponse(makeValidAiPayload({ data_source: 'DEMO_TEST' }), 3),
    (err) => err.statusCode === 502
  );
  assert.throws(
    () => validateAiPredictResponse(makeValidAiPayload({ horizon_months: 6 }), 3),
    (err) => err.statusCode === 502
  );
  assert.throws(
    () => validateAiPredictResponse({ success: false }, 3),
    (err) => err.statusCode === 502
  );
});

test('generateActualPrediction persists valid ACTUAL run with consistent run_id and audit log', async () => {
  const dbPool = makeMockPool();
  let savedRows = [];
  let auditPayload = null;

  const result = await generateActualPrediction({
    horizonMonths: 3,
    userId: 1,
    ipAddress: '127.0.0.1',
    dbPool,
    loadRecords: async () => [],
    aiClient: async () => makeValidAiPayload(),
    saveRows: async (rows) => { savedRows = rows; return rows.length; },
    writeAudit: async (entry) => { auditPayload = entry; },
  });

  assert.equal(result.persisted, true);
  assert.ok(result.runId);
  assert.equal(savedRows.length, 6); // 3 total + 3 category rows
  assert.ok(savedRows.every((r) => r.runId === result.runId));
  assert.equal(dbPool.state.committed, true);
  assert.equal(dbPool.state.rolledBack, false);
  assert.equal(dbPool.state.released, true);
  assert.equal(auditPayload.action, 'GENERATE_PREDICTION');
});

test('generateActualPrediction rolls back transaction on DB failure', async () => {
  const dbPool = makeMockPool({ failInsert: true });

  await assert.rejects(
    () => generateActualPrediction({
      horizonMonths: 3,
      userId: 1,
      dbPool,
      loadRecords: async () => [],
      aiClient: async () => makeValidAiPayload(),
      saveRows: async () => { throw new Error('Simulated DB insert error'); },
      writeAudit: async () => {},
    }),
    /Simulated DB insert error/
  );

  assert.equal(dbPool.state.began, true);
  assert.equal(dbPool.state.committed, false);
  assert.equal(dbPool.state.rolledBack, true);
  assert.equal(dbPool.state.released, true);
});

test('generateActualPrediction never persists INSUFFICIENT or DEMO_TEST forecasts', async () => {
  let saveCalled = false;
  const insuf = await generateActualPrediction({
    horizonMonths: 3,
    userId: 1,
    dbPool: makeMockPool(),
    loadRecords: async () => [],
    aiClient: async () => makeValidAiPayload({ total_confidence_level: 'INSUFFICIENT', monthly_totals: [], categories: [] }),
    saveRows: async () => { saveCalled = true; },
    writeAudit: async () => {},
  });
  assert.equal(insuf.persisted, false);
  assert.equal(insuf.runId, null);
  assert.equal(saveCalled, false);

  await assert.rejects(
    () => generateActualPrediction({
      horizonMonths: 3,
      userId: 1,
      dbPool: makeMockPool(),
      loadRecords: async () => [],
      aiClient: async () => makeValidAiPayload({ data_source: 'DEMO_TEST' }),
      saveRows: async () => { saveCalled = true; },
      writeAudit: async () => {},
    }),
    (err) => err.statusCode === 502
  );
  assert.equal(saveCalled, false);
});

test('generateActualPrediction rejects duplicate category/month targets in AI response', async () => {
  const dupPayload = makeValidAiPayload({
    monthly_totals: [
      { target_year: 2026, target_month: 5, period: '2026-05', financial_year: '2026-2027', predicted_amount: 100 },
      { target_year: 2026, target_month: 5, period: '2026-05', financial_year: '2026-2027', predicted_amount: 100 },
    ],
  });
  await assert.rejects(
    () => generateActualPrediction({
      horizonMonths: 3,
      userId: 1,
      dbPool: makeMockPool(),
      loadRecords: async () => [],
      aiClient: async () => dupPayload,
      saveRows: async () => {},
      writeAudit: async () => {},
    }),
    (err) => err.statusCode === 502 && /Duplicate forecast target/.test(err.message)
  );
});

test('validators reject invalid horizons and pagination params', () => {
  const run = (fn, req) => new Promise((resolve) => fn(req, {}, (err) => resolve(err)));
  return Promise.all([
    run(validateGeneratePrediction, { body: { horizonMonths: 4 } }).then((e) => assert.equal(e.statusCode, 400)),
    run(validateGeneratePrediction, { body: { horizonMonths: 3 } }).then((e) => assert.equal(e, undefined)),
    run(validateLatestPredictionQuery, { query: { horizon: '2' } }).then((e) => assert.equal(e.statusCode, 400)),
    run(validatePredictionHistoryQuery, { query: { limit: '500' } }).then((e) => assert.equal(e.statusCode, 400)),
  ]);
});
