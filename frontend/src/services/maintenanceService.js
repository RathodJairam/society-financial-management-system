import api from './api';

export async function generateMonthlyDuesRequest({ billingYear, billingMonth }) {
  return api.post('/maintenance/generate', {
    billingYear: Number(billingYear),
    billingMonth: Number(billingMonth),
  });
}

export async function fetchMaintenanceDues(params = {}) {
  return api.get('/maintenance/dues', { params });
}

export async function fetchMaintenanceDueById(id) {
  return api.get(`/maintenance/dues/${id}`);
}

export async function fetchFamilyMaintenanceDues(familyId, params = {}) {
  return api.get(`/maintenance/family/${familyId}`, { params });
}

export async function fetchFamilyMaintenancePayments(familyId, params = {}) {
  return api.get(`/maintenance/family/${familyId}/payments`, { params });
}

export async function recordMaintenancePaymentRequest(payload) {
  return api.post('/maintenance/payments', payload);
}

export async function fetchMaintenancePayments(params = {}) {
  return api.get('/maintenance/payments', { params });
}

export async function fetchMaintenanceSummary(params = {}) {
  return api.get('/maintenance/summary', { params });
}

export async function fetchMaintenanceDefaulters(params = {}) {
  return api.get('/maintenance/defaulters', { params });
}
