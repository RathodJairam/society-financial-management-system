import api from './api';

export async function fetchDocuments(params = {}) {
  return api.get('/documents', { params });
}

export async function fetchDocumentDetails(id) {
  return api.get(`/documents/${id}`);
}

export async function uploadDocument(formData, onUploadProgress) {
  return api.post('/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
}

export async function updateDocumentMetadata(id, payload) {
  return api.put(`/documents/${id}`, payload);
}

export async function archiveDocument(id) {
  return api.patch(`/documents/${id}/archive`);
}

export async function deleteDocument(id) {
  return api.delete(`/documents/${id}`);
}

export async function fetchDocumentBlob(id, mode = 'preview') {
  const endpoint = mode === 'download' ? `/documents/${id}/download` : `/documents/${id}/preview`;
  return api.get(endpoint, { responseType: 'blob' });
}
