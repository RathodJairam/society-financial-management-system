import { Router } from 'express';
import {
  approve,
  create,
  getById,
  list,
  listSocietyActivities,
  reject,
  update,
  updateStatus,
} from '../controllers/activity.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateActivityApprove,
  validateActivityIdParam,
  validateActivityReject,
  validateActivityStatusUpdate,
  validateCreateActivity,
  validateUpdateActivity,
} from '../validators/activity.validator.js';

const router = Router();

const canManageActivities = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER);
const canApproveActivities = authorizeRoles(ROLES.ADMIN, ROLES.COMMITTEE_MEMBER);
const canViewActivities = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate);

// Safe read-only approved activities endpoint for all authenticated roles (including RESIDENT)
router.get('/society', listSocietyActivities);

router.post('/', canManageActivities, validateCreateActivity, create);
router.get('/', canViewActivities, list);
router.get('/:id', canViewActivities, validateActivityIdParam, getById);
router.put('/:id', canManageActivities, validateActivityIdParam, validateUpdateActivity, update);
router.post('/:id/approve', canApproveActivities, validateActivityIdParam, validateActivityApprove, approve);
router.post('/:id/reject', canApproveActivities, validateActivityIdParam, validateActivityReject, reject);
router.patch('/:id/status', canManageActivities, validateActivityIdParam, validateActivityStatusUpdate, updateStatus);

export default router;
