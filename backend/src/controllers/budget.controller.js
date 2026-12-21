import {
  createBudget,
  getBudgetById,
  getBudgets,
  getBudgetSummary,
  getBudgetUtilization,
  updateBudget,
} from '../services/budget.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

export const create = asyncHandler(async (req, res) => {
  const budget = await createBudget(req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Budget created successfully', data: { budget } });
});

export const list = asyncHandler(async (req, res) => {
  const result = await getBudgets(req.query);
  res.status(200).json({ success: true, data: result });
});

export const getById = asyncHandler(async (req, res) => {
  const budget = await getBudgetById(req.params.id);
  res.status(200).json({ success: true, data: { budget } });
});

export const update = asyncHandler(async (req, res) => {
  const budget = await updateBudget(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Budget updated successfully', data: { budget } });
});

export const summary = asyncHandler(async (req, res) => {
  const result = await getBudgetSummary(req.query);
  res.status(200).json({ success: true, data: result });
});

export const utilization = asyncHandler(async (req, res) => {
  const result = await getBudgetUtilization(req.params.id);
  res.status(200).json({ success: true, data: result });
});
