import api from './api';

export async function fetchUsers(params = {}) {
  return api.get('/users', { params });
}

export async function fetchUserById(id) {
  return api.get(`/users/${id}`);
}

export async function createUserRequest(payload) {
  return api.post('/users', payload);
}

export async function updateUserRequest(id, payload) {
  return api.put(`/users/${id}`, payload);
}

export async function updateUserRoleRequest(id, role) {
  return api.patch(`/users/${id}/role`, { role });
}

export async function updateUserStatusRequest(id, isActive) {
  return api.patch(`/users/${id}/status`, { isActive });
}
