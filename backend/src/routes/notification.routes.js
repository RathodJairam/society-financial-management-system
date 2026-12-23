import { Router } from 'express';
import {
  deliveryStatus,
  dispatchMaintenanceReminders,
  getPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestAlert,
  unreadNotificationCount,
  updatePreferences,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requireAdmin, requireAdminOrTreasurer } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateDispatchReminders,
  validateNotificationIdParam,
  validatePaginationQuery,
  validateUpdatePreferences,
} from '../validators/notification.validator.js';

const router = Router();

const allAuthenticatedRoles = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER,
  ROLES.RESIDENT
);

router.use(authenticate);

router.get('/', allAuthenticatedRoles, validatePaginationQuery, listNotifications);
router.get('/unread-count', allAuthenticatedRoles, unreadNotificationCount);
router.get('/preferences', allAuthenticatedRoles, getPreferences);
router.put('/preferences', allAuthenticatedRoles, validateUpdatePreferences, updatePreferences);
router.get('/delivery-status', requireAdminOrTreasurer, deliveryStatus);
router.post('/test', requireAdmin, sendTestAlert);
router.patch('/read-all', allAuthenticatedRoles, markAllNotificationsRead);
router.patch('/:id/read', allAuthenticatedRoles, validateNotificationIdParam, markNotificationRead);
router.post('/dispatch-reminders', requireAdminOrTreasurer, validateDispatchReminders, dispatchMaintenanceReminders);

export default router;
