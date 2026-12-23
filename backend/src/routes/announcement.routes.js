import { Router } from 'express';
import {
  createAnnouncement,
  listAnnouncements,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requireAdminOrTreasurer } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateCreateAnnouncement,
  validatePaginationQuery,
} from '../validators/notification.validator.js';

const router = Router();

const allAuthenticatedRoles = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER,
  ROLES.RESIDENT
);

router.use(authenticate);

router.get('/', allAuthenticatedRoles, validatePaginationQuery, listAnnouncements);
router.post('/', requireAdminOrTreasurer, validateCreateAnnouncement, createAnnouncement);

export default router;
