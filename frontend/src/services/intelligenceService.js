import api from './api';

export async function fetchBudgetRisk(financialYear) {
  const params = financialYear ? { financialYear } : {};
  return api.get('/intelligence/budget-risk', { params });
}

export async function fetchFinancialTrends(financialYear) {
  const params = financialYear ? { financialYear } : {};
  return api.get('/intelligence/trends', { params });
}

export async function fetchFinancialSummary(financialYear) {
  const params = financialYear ? { financialYear } : {};
  return api.get('/intelligence/summary', { params });
}

export async function fetchExpenseAnomalies(financialYear) {
  const params = financialYear ? { financialYear } : {};
  return api.get('/intelligence/anomalies', { params });
}

export async function fetchMaintenanceForecast(financialYear) {
  const params = financialYear ? { financialYear } : {};
  return api.get('/intelligence/maintenance-forecast', { params });
}
