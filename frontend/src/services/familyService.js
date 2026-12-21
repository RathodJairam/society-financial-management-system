import api from './api';

export async function fetchFamilies(params = {}) {
  return api.get('/families', { params });
}

export async function fetchFamilyById(id) {
  return api.get(`/families/${id}`);
}

export async function createFamilyRequest(payload) {
  return api.post('/families', payload);
}

export async function updateFamilyRequest(id, payload) {
  return api.put(`/families/${id}`, payload);
}

export async function updateFamilyStatusRequest(id, isActive) {
  return api.patch(`/families/${id}/status`, { isActive });
}
