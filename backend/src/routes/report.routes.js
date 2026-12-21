import { Router } from 'express';
import { yearlyComparison } from '../controllers/report.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import { validateYearlyComparisonQuery } from '../validators/report.validator.js';

const router = Router();

const canViewReports = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate, canViewReports);

router.get('/yearly-comparison', validateYearlyComparisonQuery, yearlyComparison);

export default router;
