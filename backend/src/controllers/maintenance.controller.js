import {
  generateMonthlyDues,
  getDefaulters,
  getDueDetails,
  getDues,
  getFamilyDues,
  getFamilyPayments,
  getMaintenanceSummary,
  getPayments,
  recordMaintenancePayment,
} from '../services/maintenance.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

export const generate = asyncHandler(async (req, res) => {
  const result = await generateMonthlyDues(req.body, getActor(req));
  res.status(201).json({
    success: true,
    message: 'Monthly maintenance dues generated successfully',
    data: result,
  });
});

export const listDues = asyncHandler(async (req, res) => {
  const result = await getDues(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getDueById = asyncHandler(async (req, res) => {
  const result = await getDueDetails(req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const listByFamily = asyncHandler(async (req, res) => {
  const result = await getFamilyDues(req.params.familyId, req.query, req.user);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const listPaymentsByFamily = asyncHandler(async (req, res) => {
  const result = await getFamilyPayments(req.params.familyId, req.query, req.user);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const result = await recordMaintenancePayment(req.body, getActor(req));
  res.status(201).json({
    success: true,
    message: 'Maintenance payment recorded successfully',
    data: result,
  });
});

export const listPayments = asyncHandler(async (req, res) => {
  const result = await getPayments(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const summary = asyncHandler(async (req, res) => {
  const result = await getMaintenanceSummary(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const defaulters = asyncHandler(async (req, res) => {
  const result = await getDefaulters(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});
