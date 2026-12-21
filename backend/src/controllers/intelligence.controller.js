import {
  getBudgetRiskAnalysis,
  getCurrentFinancialYear,
  getExpenseAnomalyAnalysis,
  getFinancialTrendsAnalysis,
  getMaintenanceCollectionForecast,
  getRuleBasedFinancialSummary,
} from '../services/intelligence.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const fetchBudgetRisk = asyncHandler(async (req, res) => {
  const fy = req.query.financialYear || getCurrentFinancialYear();
  const data = await getBudgetRiskAnalysis(fy);
  res.status(200).json({ success: true, data });
});

export const fetchTrends = asyncHandler(async (req, res) => {
  const fy = req.query.financialYear || getCurrentFinancialYear();
  const data = await getFinancialTrendsAnalysis(fy);
  res.status(200).json({ success: true, data });
});

export const fetchSummary = asyncHandler(async (req, res) => {
  const fy = req.query.financialYear || getCurrentFinancialYear();
  const data = await getRuleBasedFinancialSummary(fy);
  res.status(200).json({ success: true, data });
});

export const fetchAnomalies = asyncHandler(async (req, res) => {
  const fy = req.query.financialYear || getCurrentFinancialYear();
  const data = await getExpenseAnomalyAnalysis(fy);
  res.status(200).json({ success: true, data });
});

export const fetchMaintenanceForecast = asyncHandler(async (req, res) => {
  const fy = req.query.financialYear || getCurrentFinancialYear();
  const data = await getMaintenanceCollectionForecast(fy);
  res.status(200).json({ success: true, data });
});
