import { Router } from 'express';
import {
  fetchAnomalies,
  fetchBudgetRisk,
  fetchMaintenanceForecast,
  fetchSummary,
  fetchTrends,
} from '../controllers/intelligence.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import { validateIntelligenceQuery } from '../validators/intelligence.validator.js';

const router = Router();

const canViewIntelligence = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER
);

router.use(authenticate, canViewIntelligence);

router.get('/budget-risk', validateIntelligenceQuery, fetchBudgetRisk);
router.get('/trends', validateIntelligenceQuery, fetchTrends);
router.get('/summary', validateIntelligenceQuery, fetchSummary);
router.get('/anomalies', validateIntelligenceQuery, fetchAnomalies);
router.get('/maintenance-forecast', validateIntelligenceQuery, fetchMaintenanceForecast);

export default router;
