import {
  generateActualPrediction,
  getActualVsPredicted,
  getExpenseDataQualitySummary,
  getHistoricalMonthlyReport,
  getLatestPrediction,
  getModelComparison,
  getPredictionHistory,
} from '../services/prediction.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const fetchDataSummary = asyncHandler(async (_req, res) => {
  const data = await getExpenseDataQualitySummary();
  res.status(200).json({
    success: true,
    data,
  });
});

export const fetchHistoricalMonthly = asyncHandler(async (req, res) => {
  const { financialYear, startDate, endDate, categoryId } = req.query;
  const data = await getHistoricalMonthlyReport({
    financialYear: financialYear || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    categoryId: categoryId || undefined,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const createPredictionRun = asyncHandler(async (req, res) => {
  const horizonMonths = Number(req.body.horizonMonths);
  const data = await generateActualPrediction({
    horizonMonths,
    userId: req.user.id,
    ipAddress: req.ip || null,
  });
  res.status(data.persisted ? 201 : 200).json({
    success: true,
    message: data.persisted
      ? 'Actual expense prediction generated and saved successfully.'
      : 'Actual historical data is currently insufficient; no forecast was saved.',
    data,
  });
});

export const fetchLatestPrediction = asyncHandler(async (req, res) => {
  const horizonMonths = req.query.horizon ? Number(req.query.horizon) : undefined;
  const data = await getLatestPrediction(horizonMonths);
  res.status(200).json({
    success: true,
    data,
    ...(data === null && { message: 'No persisted actual prediction runs found yet.' }),
  });
});

export const fetchPredictionHistory = asyncHandler(async (req, res) => {
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const data = await getPredictionHistory({ page, limit });
  res.status(200).json({
    success: true,
    data,
  });
});

export const fetchModelComparison = asyncHandler(async (req, res) => {
  const runId = typeof req.query.runId === 'string' && req.query.runId.trim() !== '' ? req.query.runId.trim() : null;
  const data = await getModelComparison({ runId });
  res.status(200).json({
    success: true,
    data,
  });
});

export const fetchActualVsPredicted = asyncHandler(async (req, res) => {
  const limit = req.query.limit ? Math.min(100, Math.max(1, Number(req.query.limit))) : 24;
  const data = await getActualVsPredicted({ limit });
  res.status(200).json({
    success: true,
    data,
  });
});
