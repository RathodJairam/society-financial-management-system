import { getAppHealth, getDatabaseHealth } from '../services/health.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * GET /api/health
 */
export function checkAppHealth(_req, res) {
  const health = getAppHealth();
  res.status(200).json({
    success: true,
    ...health,
  });
}

/**
 * GET /api/health/db
 */
export const checkDbHealth = asyncHandler(async (_req, res) => {
  const result = await getDatabaseHealth();
  res.status(result.statusCode).json(result.payload);
});
