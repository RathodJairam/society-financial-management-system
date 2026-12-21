import api from './api';

function buildParams(financialYear, extra = {}) {
  const params = { ...extra };
  if (financialYear && financialYear !== 'ALL') {
    params.financialYear = financialYear;
  }
  return params;
}

export async function fetchDashboardOverview(financialYear) {
  return api.get('/dashboard/overview', { params: buildParams(financialYear) });
}

export async function fetchMonthlyReport(financialYear) {
  return api.get('/dashboard/monthly-report', { params: buildParams(financialYear) });
}

export async function fetchExpenseAnalytics(financialYear) {
  return api.get('/dashboard/expense-analytics', { params: buildParams(financialYear) });
}

export async function fetchMaintenanceAnalytics(financialYear) {
  return api.get('/dashboard/maintenance-analytics', { params: buildParams(financialYear) });
}

export async function fetchBudgetAnalytics(financialYear) {
  return api.get('/dashboard/budget-analytics', { params: buildParams(financialYear) });
}

export async function fetchRecentTransactions(page = 1, limit = 5) {
  return api.get('/dashboard/recent-transactions', { params: { page, limit } });
}
