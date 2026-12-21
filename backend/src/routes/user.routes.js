import { Router } from 'express';
import { create, getById, list, update, updateRole, updateStatus } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/rbac.middleware.js';
import {
  validateCreateUser,
  validateRoleUpdate,
  validateStatusUpdate,
  validateUpdateUser,
  validateUserIdParam,
} from '../validators/user.validator.js';

const router = Router();

// All user management routes require an authenticated ADMIN
router.use(authenticate, requireAdmin);

router.post('/', validateCreateUser, create);
router.get('/', list);
router.get('/:id', validateUserIdParam, getById);
router.put('/:id', validateUserIdParam, validateUpdateUser, update);
router.patch('/:id/role', validateUserIdParam, validateRoleUpdate, updateRole);
router.patch('/:id/status', validateUserIdParam, validateStatusUpdate, updateStatus);

export default router;
