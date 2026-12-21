import { getYearlyComparison } from '../services/report.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const yearlyComparison = asyncHandler(async (req, res) => {
  const data = await getYearlyComparison(req.query);
  res.status(200).json({ success: true, data });
});
