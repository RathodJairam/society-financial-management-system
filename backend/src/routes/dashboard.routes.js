import { Router } from 'express';
import {
  budgetAnalytics,
  expenseAnalytics,
  maintenanceAnalytics,
  monthlyReport,
  overview,
  recentTransactions,
} from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import { validateDashboardFilters } from '../validators/dashboard.validator.js';

const router = Router();

const canViewDashboard = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate, canViewDashboard);

router.get('/overview', validateDashboardFilters, overview);
router.get('/monthly-report', validateDashboardFilters, monthlyReport);
router.get('/expense-analytics', validateDashboardFilters, expenseAnalytics);
router.get('/maintenance-analytics', validateDashboardFilters, maintenanceAnalytics);
router.get('/budget-analytics', validateDashboardFilters, budgetAnalytics);
router.get('/recent-transactions', validateDashboardFilters, recentTransactions);

export default router;
