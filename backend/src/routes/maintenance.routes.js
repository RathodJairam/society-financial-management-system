import { Router } from 'express';
import {
  defaulters,
  generate,
  getDueById,
  listByFamily,
  listDues,
  listPayments,
  listPaymentsByFamily,
  recordPayment,
  summary,
} from '../controllers/maintenance.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateDateQueryRange,
  validateGenerateDues,
  validatePositiveIntParam,
  validateRecordPayment,
} from '../validators/maintenance.validator.js';

const router = Router();

const canManageMaintenance = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER);
const canViewMaintenanceReports = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER
);
const canViewFamilyDues = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER,
  ROLES.RESIDENT
);

router.use(authenticate);

router.post('/generate', canManageMaintenance, validateGenerateDues, generate);
router.get('/dues', canViewMaintenanceReports, listDues);
router.get('/dues/:id', canViewMaintenanceReports, validatePositiveIntParam('id'), getDueById);
router.get('/family/:familyId', canViewFamilyDues, validatePositiveIntParam('familyId'), listByFamily);
router.get(
  '/family/:familyId/payments',
  canViewFamilyDues,
  validatePositiveIntParam('familyId'),
  validateDateQueryRange,
  listPaymentsByFamily
);
router.post('/payments', canManageMaintenance, validateRecordPayment, recordPayment);
router.get('/payments', canViewMaintenanceReports, validateDateQueryRange, listPayments);
router.get('/summary', canViewMaintenanceReports, summary);
router.get('/defaulters', canViewMaintenanceReports, defaulters);

export default router;
