import api from './api';

export async function loginRequest(credentials) {
  return api.post('/auth/login', credentials);
}

export async function fetchCurrentUserRequest() {
  return api.get('/auth/me');
}
