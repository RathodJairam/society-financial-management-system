import api from './api';

// Categories
export async function fetchExpenseCategories() {
  return api.get('/expenses/categories');
}

export async function createExpenseCategoryRequest(payload) {
  return api.post('/expenses/categories', payload);
}

// Vendors
export async function fetchExpenseVendors(params = {}) {
  return api.get('/expenses/vendors', { params });
}

export async function createExpenseVendorRequest(payload) {
  return api.post('/expenses/vendors', payload);
}

// Expense Requests
export async function createExpenseRequest(payload) {
  return api.post('/expenses/requests', payload);
}

export async function fetchExpenseRequests(params = {}) {
  return api.get('/expenses/requests', { params });
}

export async function fetchExpenseRequestById(id) {
  return api.get(`/expenses/requests/${id}`);
}

export async function updateExpenseRequest(id, payload) {
  return api.put(`/expenses/requests/${id}`, payload);
}

// Invoices (metadata only — backend does not support multipart file upload)
export async function attachInvoiceMetadataRequest(requestId, payload) {
  return api.post(`/expenses/requests/${requestId}/invoices`, payload);
}

export async function fetchRequestInvoices(requestId) {
  return api.get(`/expenses/requests/${requestId}/invoices`);
}

// Maker-Checker Approval & Payment
export async function approveExpenseRequest(requestId, remarks = '') {
  return api.post(`/expenses/requests/${requestId}/approve`, { remarks });
}

export async function rejectExpenseRequest(requestId, remarks) {
  return api.post(`/expenses/requests/${requestId}/reject`, { remarks });
}

export async function payExpenseRequest(requestId, payload) {
  return api.post(`/expenses/requests/${requestId}/pay`, payload);
}

// Recorded Expenses & Summary
export async function fetchRecordedExpenses(params = {}) {
  return api.get('/expenses', { params });
}

export async function fetchRecordedExpenseById(id) {
  return api.get(`/expenses/${id}`);
}

export async function fetchExpenseSummary(params = {}) {
  return api.get('/expenses/summary', { params });
}
