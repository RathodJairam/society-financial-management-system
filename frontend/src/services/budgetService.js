import api from './api';

export async function fetchBudgets(params = {}) {
  return api.get('/budgets', { params });
}

export async function fetchBudgetById(id) {
  return api.get(`/budgets/${id}`);
}

export async function createBudgetRequest(payload) {
  return api.post('/budgets', payload);
}

export async function updateBudgetRequest(id, payload) {
  return api.put(`/budgets/${id}`, payload);
}

export async function fetchBudgetSummary(params = {}) {
  return api.get('/budgets/summary', { params });
}

export async function fetchBudgetUtilization(id) {
  return api.get(`/budgets/${id}/utilization`);
}
