import { Router } from 'express';
import {
  exportExcelReport,
  exportPdfReport,
  generateReport,
  yearlyComparison,
} from '../controllers/report.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requireAdminOrTreasurer } from '../middleware/rbac.middleware.js';
import { createRateLimiter } from '../middleware/security.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateReportQuery,
  validateYearlyComparisonQuery,
} from '../validators/report.validator.js';

const router = Router();

const canViewReports = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);
const exportRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many report export requests. Please wait a few minutes and try again.',
});

router.use(authenticate);

router.get('/yearly-comparison', canViewReports, validateYearlyComparisonQuery, yearlyComparison);
router.get('/generate', canViewReports, validateReportQuery, generateReport);
router.get('/export/pdf', requireAdminOrTreasurer, exportRateLimiter, validateReportQuery, exportPdfReport);
router.get('/export/excel', requireAdminOrTreasurer, exportRateLimiter, validateReportQuery, exportExcelReport);

export default router;
