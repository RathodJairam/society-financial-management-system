import api from './api';

export async function fetchNotifications({
  page = 1,
  limit = 20,
  unreadOnly = false,
  category = 'ALL',
} = {}) {
  const params = { page, limit };
  if (unreadOnly) params.unreadOnly = 'true';
  if (category && category !== 'ALL') params.category = category;
  return api.get('/notifications', { params });
}

export async function fetchUnreadCount() {
  return api.get('/notifications/unread-count');
}

export async function markNotificationRead(id) {
  return api.patch(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead() {
  return api.patch('/notifications/read-all');
}

export async function fetchNotificationPreferences() {
  return api.get('/notifications/preferences');
}

export async function updateNotificationPreferences(payload) {
  return api.put('/notifications/preferences', payload);
}

export async function fetchNotificationDeliveryStatus() {
  return api.get('/notifications/delivery-status');
}

export async function sendTestNotification() {
  return api.post('/notifications/test');
}

export async function fetchAnnouncements({ page = 1, limit = 20 } = {}) {
  return api.get('/announcements', { params: { page, limit } });
}

export async function createAnnouncement({ title, message, targetRole }) {
  return api.post('/announcements', { title, message, targetRole });
}
