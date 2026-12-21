import { Router } from 'express';
import { create, getById, list, update } from '../controllers/flat.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requireAdmin } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateCreateFlat,
  validateFlatIdParam,
  validateUpdateFlat,
} from '../validators/flat.validator.js';

const router = Router();

const canViewFlats = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate);

router.post('/', requireAdmin, validateCreateFlat, create);
router.get('/', canViewFlats, list);
router.get('/:id', canViewFlats, validateFlatIdParam, getById);
router.put('/:id', requireAdmin, validateFlatIdParam, validateUpdateFlat, update);

export default router;
