import { Router } from 'express';
import { create, getById, list, summary, update, utilization } from '../controllers/budget.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateBudgetIdParam,
  validateCreateBudget,
  validateUpdateBudget,
} from '../validators/budget.validator.js';

const router = Router();

const canManageBudgets = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER);
const canViewBudgets = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate);

// Summary must be mounted before /:id
router.get('/summary', canViewBudgets, summary);

router.post('/', canManageBudgets, validateCreateBudget, create);
router.get('/', canViewBudgets, list);
router.get('/:id', canViewBudgets, validateBudgetIdParam, getById);
router.put('/:id', canManageBudgets, validateBudgetIdParam, validateUpdateBudget, update);
router.get('/:id/utilization', canViewBudgets, validateBudgetIdParam, utilization);

export default router;
