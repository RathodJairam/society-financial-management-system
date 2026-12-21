import { Router } from 'express';
import { create, getById, list, update, updateStatus } from '../controllers/family.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requireAdmin } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateCreateFamily,
  validateFamilyIdParam,
  validateFamilyStatusUpdate,
  validateUpdateFamily,
} from '../validators/family.validator.js';

const router = Router();

const canViewFamilies = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate);

router.post('/', requireAdmin, validateCreateFamily, create);
router.get('/', canViewFamilies, list);
router.get('/:id', canViewFamilies, validateFamilyIdParam, getById);
router.put('/:id', requireAdmin, validateFamilyIdParam, validateUpdateFamily, update);
router.patch('/:id/status', requireAdmin, validateFamilyIdParam, validateFamilyStatusUpdate, updateStatus);

export default router;
