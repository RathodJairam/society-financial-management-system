import {
  getBudgetAnalytics,
  getDashboardOverview,
  getExpenseAnalytics,
  getMaintenanceAnalytics,
  getMonthlyReport,
  getRecentTransactions,
} from '../services/dashboard.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await getDashboardOverview(req.query);
  res.status(200).json({ success: true, data });
});

export const monthlyReport = asyncHandler(async (req, res) => {
  const data = await getMonthlyReport(req.query);
  res.status(200).json({ success: true, data });
});

export const expenseAnalytics = asyncHandler(async (req, res) => {
  const data = await getExpenseAnalytics(req.query);
  res.status(200).json({ success: true, data });
});

export const maintenanceAnalytics = asyncHandler(async (req, res) => {
  const data = await getMaintenanceAnalytics(req.query);
  res.status(200).json({ success: true, data });
});

export const budgetAnalytics = asyncHandler(async (req, res) => {
  const data = await getBudgetAnalytics(req.query);
  res.status(200).json({ success: true, data });
});

export const recentTransactions = asyncHandler(async (req, res) => {
  const data = await getRecentTransactions(req.query);
  res.status(200).json({ success: true, data });
});
