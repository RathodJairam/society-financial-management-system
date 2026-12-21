import api from './api';

export async function fetchActivities(params = {}) {
  return api.get('/activities', { params });
}

export async function fetchActivityById(id) {
  return api.get(`/activities/${id}`);
}

export async function createActivityRequest(payload) {
  return api.post('/activities', payload);
}

export async function updateActivityRequest(id, payload) {
  return api.put(`/activities/${id}`, payload);
}

export async function approveActivityRequest(id, remarks = '') {
  return api.post(`/activities/${id}/approve`, { remarks });
}

export async function rejectActivityRequest(id, remarks) {
  return api.post(`/activities/${id}/reject`, { remarks });
}

export async function updateActivityStatusRequest(id, status) {
  return api.patch(`/activities/${id}/status`, { status });
}

export async function fetchResidentActivities(params = {}) {
  return api.get('/activities/society', { params });
}
