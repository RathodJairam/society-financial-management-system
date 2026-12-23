import api from './api';

export async function fetchYearlyComparison({ limit = 6, financialYears } = {}) {
  const params = { limit };
  if (Array.isArray(financialYears) && financialYears.length > 0) {
    params.financialYears = financialYears.join(',');
  }
  return api.get('/reports/yearly-comparison', { params });
}

export async function fetchStructuredReport(params = {}) {
  return api.get('/reports/generate', { params });
}

export async function downloadReportExport(format, params = {}) {
  const endpoint = format === 'pdf' ? '/reports/export/pdf' : '/reports/export/excel';
  return api.get(endpoint, { params, responseType: 'blob' });
}
