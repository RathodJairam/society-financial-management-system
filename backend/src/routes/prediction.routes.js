import { Router } from 'express';
import {
  createPredictionRun,
  fetchActualVsPredicted,
  fetchDataSummary,
  fetchHistoricalMonthly,
  fetchLatestPrediction,
  fetchModelComparison,
  fetchPredictionHistory,
} from '../controllers/prediction.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requireAdminOrTreasurer } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateGeneratePrediction,
  validateHistoricalMonthlyQuery,
  validateLatestPredictionQuery,
  validatePredictionHistoryQuery,
} from '../validators/prediction.validator.js';

const router = Router();

const canViewPredictionData = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER
);

router.use(authenticate);

// View endpoints (ADMIN, TREASURER, COMMITTEE_MEMBER)
router.get('/data-summary', canViewPredictionData, fetchDataSummary);
router.get('/historical-monthly', canViewPredictionData, validateHistoricalMonthlyQuery, fetchHistoricalMonthly);
router.get('/latest', canViewPredictionData, validateLatestPredictionQuery, fetchLatestPrediction);
router.get('/history', canViewPredictionData, validatePredictionHistoryQuery, fetchPredictionHistory);
router.get('/model-comparison', canViewPredictionData, fetchModelComparison);
router.get('/actual-vs-predicted', canViewPredictionData, fetchActualVsPredicted);

// Generate endpoint (ADMIN, TREASURER only)
router.post('/generate', requireAdminOrTreasurer, validateGeneratePrediction, createPredictionRun);

export default router;
