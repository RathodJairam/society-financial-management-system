import { createAuditLog } from '../models/audit.model.js';
import {
  getAnnouncementsForUser,
  getMyNotificationPreferences,
  getMyNotifications,
  getMyUnreadCount,
  getNotificationDeliveryStatus,
  markAllMyNotificationsRead,
  markMyNotificationRead,
  publishAnnouncement,
  runScheduledMaintenanceReminders,
  sendAdminTestNotification,
  updateMyNotificationPreferences,
} from '../services/notification.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const unreadOnly = req.query.unreadOnly === 'true';
  const category = req.query.category || 'ALL';

  const data = await getMyNotifications({
    userId: req.user.id,
    page,
    limit,
    unreadOnly,
    category,
  });
  res.status(200).json({ success: true, data });
});

export const unreadNotificationCount = asyncHandler(async (req, res) => {
  const data = await getMyUnreadCount(req.user.id);
  res.status(200).json({ success: true, data });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const data = await markMyNotificationRead({
    notificationId: req.params.id,
    userId: req.user.id,
  });
  res.status(200).json({ success: true, data });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const data = await markAllMyNotificationsRead(req.user.id);
  res.status(200).json({ success: true, data });
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const data = await publishAnnouncement({
    title: req.body.title,
    message: req.body.message,
    targetRole: req.body.targetRole,
    actor: req.user,
    ipAddress: req.ip || null,
  });
  res.status(201).json({
    success: true,
    message: 'Announcement published successfully.',
    data,
  });
});

export const listAnnouncements = asyncHandler(async (req, res) => {
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 20;

  const data = await getAnnouncementsForUser({
    userRole: req.user.role,
    page,
    limit,
  });
  res.status(200).json({ success: true, data });
});

export const dispatchMaintenanceReminders = asyncHandler(async (req, res) => {
  const refStr = req.body?.referenceDate ? String(req.body.referenceDate).trim() : null;
  const refDate = refStr ? new Date(`${refStr}T10:00:00+05:30`) : new Date();
  const data = await runScheduledMaintenanceReminders(refDate);

  await createAuditLog({
    userId: req.user.id,
    action: 'DISPATCH_MAINTENANCE_REMINDERS',
    entityType: 'notifications',
    entityId: 0,
    oldValues: null,
    newValues: data,
    ipAddress: req.ip || null,
  });

  res.status(200).json({
    success: true,
    message: 'Maintenance reminder check completed.',
    data,
  });
});

export const getPreferences = asyncHandler(async (req, res) => {
  const data = await getMyNotificationPreferences(req.user.id);
  res.status(200).json({ success: true, data });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const data = await updateMyNotificationPreferences({
    userId: req.user.id,
    inAppEnabled: req.body.inAppEnabled,
    emailEnabled: req.body.emailEnabled,
    maintenanceReminders: req.body.maintenanceReminders,
    ipAddress: req.ip || null,
  });
  res.status(200).json({
    success: true,
    message: 'Notification preferences updated.',
    data,
  });
});

export const deliveryStatus = asyncHandler(async (_req, res) => {
  const data = await getNotificationDeliveryStatus();
  res.status(200).json({ success: true, data });
});

export const sendTestAlert = asyncHandler(async (req, res) => {
  const data = await sendAdminTestNotification({
    userId: req.user.id,
    ipAddress: req.ip || null,
  });
  res.status(201).json({
    success: true,
    message: 'Test system notification sent to your account.',
    data,
  });
});
