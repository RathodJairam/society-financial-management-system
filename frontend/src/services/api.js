import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

export const TOKEN_STORAGE_KEY = 'sf_access_token';

export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export function clearStoredToken() {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

/**
 * Centralized Axios instance for Society Financial Management System API calls.
 * Attaches Bearer JWT from sessionStorage and normalizes API errors.
 */
const api = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status || 0;
    const requestUrl = error.config?.url || '';

    // Clear session and notify AuthContext on 401 for protected endpoints
    if (status === 401 && !requestUrl.includes('/auth/login')) {
      clearStoredToken();
      window.dispatchEvent(new CustomEvent('sf:unauthorized'));
    }

    const isTimeout = error.code === 'ECONNABORTED' || String(error.message || '').toLowerCase().includes('timeout');
    const isNetworkError = !error.response;

    let message = error.response?.data?.message;
    if (!message) {
      if (isTimeout) {
        message = 'Request timed out while waiting for the backend server. Please try again.';
      } else if (isNetworkError) {
        message = `Cannot reach the backend server (${baseURL}). Please ensure the backend service is running.`;
      } else if (status === 503) {
        message = 'Service temporarily unavailable. Please check that the database service is running.';
      } else {
        message = error.message || 'An unexpected error occurred.';
      }
    }

    const normalizedError = {
      status,
      isNetworkError,
      isTimeout,
      requestId: error.response?.data?.requestId || null,
      message,
      details: error.response?.data?.details || null,
    };
    return Promise.reject(normalizedError);
  }
);

export const apiConfig = {
  baseURL,
};

export default api;
