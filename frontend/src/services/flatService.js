import api from './api';

export async function fetchFlats(params = {}) {
  return api.get('/flats', { params });
}

export async function fetchFlatById(id) {
  return api.get(`/flats/${id}`);
}

export async function createFlatRequest(payload) {
  return api.post('/flats', payload);
}

export async function updateFlatRequest(id, payload) {
  return api.put(`/flats/${id}`, payload);
}
