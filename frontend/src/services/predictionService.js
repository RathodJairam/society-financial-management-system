import api from './api';

export async function fetchPredictionDataSummary() {
  return api.get('/predictions/data-summary');
}

export async function fetchHistoricalMonthlyExpenses(params = {}) {
  return api.get('/predictions/historical-monthly', { params });
}

export async function fetchLatestPrediction(horizon) {
  const params = horizon ? { horizon } : {};
  return api.get('/predictions/latest', { params });
}

export async function fetchPredictionHistory({ page = 1, limit = 10 } = {}) {
  return api.get('/predictions/history', { params: { page, limit } });
}

export async function generatePrediction(horizonMonths) {
  return api.post('/predictions/generate', { horizonMonths });
}

export async function fetchModelComparison(runId) {
  const params = runId ? { runId } : {};
  return api.get('/predictions/model-comparison', { params });
}

export async function fetchActualVsPredicted(limit = 24) {
  return api.get('/predictions/actual-vs-predicted', { params: { limit } });
}
