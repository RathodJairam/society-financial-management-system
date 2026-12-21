import api from './api';

export async function fetchYearlyComparison({ limit = 6, financialYears } = {}) {
  const params = { limit };
  if (Array.isArray(financialYears) && financialYears.length > 0) {
    params.financialYears = financialYears.join(',');
  }
  return api.get('/reports/yearly-comparison', { params });
}
