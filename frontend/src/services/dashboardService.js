import api from './api';

function buildParams(filtersOrFy, extra = {}) {
  const params = { ...extra };

  if (typeof filtersOrFy === 'string') {
    if (filtersOrFy && filtersOrFy !== 'ALL') {
      params.financialYear = filtersOrFy;
    }
    return params;
  }

  const filters = filtersOrFy || {};
  if (filters.financialYear && filters.financialYear !== 'ALL') {
    params.financialYear = filters.financialYear;
  }
  if (filters.startDate) {
    params.startDate = filters.startDate;
  }
  if (filters.endDate) {
    params.endDate = filters.endDate;
  }
  if (filters.categoryId) {
    params.categoryId = filters.categoryId;
  }
  if (filters.wing) {
    params.wing = filters.wing;
  }
  if (filters.paymentStatus) {
    params.paymentStatus = filters.paymentStatus;
  }
  if (filters.type && filters.type !== 'ALL') {
    params.type = filters.type;
  }

  return params;
}

export async function fetchDashboardOverview(filters, signal) {
  return api.get('/dashboard/overview', { params: buildParams(filters), signal });
}

export async function fetchMonthlyReport(filters, signal) {
  return api.get('/dashboard/monthly-report', { params: buildParams(filters), signal });
}

export async function fetchExpenseAnalytics(filters, signal) {
  return api.get('/dashboard/expense-analytics', { params: buildParams(filters), signal });
}

export async function fetchMaintenanceAnalytics(filters, signal) {
  return api.get('/dashboard/maintenance-analytics', { params: buildParams(filters), signal });
}

export async function fetchBudgetAnalytics(filters, signal) {
  return api.get('/dashboard/budget-analytics', { params: buildParams(filters), signal });
}

export async function fetchRecentTransactions(page = 1, limit = 5, filters = {}, signal) {
  return api.get('/dashboard/recent-transactions', {
    params: buildParams(filters, { page, limit }),
    signal,
  });
}
