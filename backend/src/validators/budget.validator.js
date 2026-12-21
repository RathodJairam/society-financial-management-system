import { ApiError } from '../utils/ApiError.js';

const FY_REGEX = /^(\d{4})-(\d{4})$/;

function isValidFinancialYear(fy) {
  if (typeof fy !== 'string') return false;
  const match = FY_REGEX.exec(fy.trim());
  if (!match) return false;
  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  return endYear === startYear + 1;
}

export function validateBudgetIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid budget ID'));
  }
  req.params.id = id;
  next();
}

export function validateCreateBudget(req, _res, next) {
  const { financialYear, categoryId, allocatedAmount, notes } = req.body || {};

  if (!isValidFinancialYear(financialYear)) {
    return next(new ApiError(400, "financialYear must be in April–March 'YYYY-YYYY' format (e.g., '2026-2027')"));
  }

  if (
    categoryId !== undefined &&
    categoryId !== null &&
    (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0)
  ) {
    return next(new ApiError(400, 'categoryId must be a positive integer or null for an annual budget'));
  }

  if (allocatedAmount === undefined || Number.isNaN(Number(allocatedAmount)) || Number(allocatedAmount) < 0) {
    return next(new ApiError(400, 'allocatedAmount is required and must be >= 0'));
  }

  if (notes !== undefined && notes !== null && typeof notes !== 'string') {
    return next(new ApiError(400, 'notes must be a string'));
  }

  next();
}

export function validateUpdateBudget(req, _res, next) {
  const body = req.body || {};

  if ('financialYear' in body || 'categoryId' in body || 'category_id' in body) {
    return next(new ApiError(400, 'financialYear and categoryId cannot be changed on an existing budget'));
  }

  if (body.allocatedAmount === undefined && body.notes === undefined) {
    return next(new ApiError(400, 'Provide allocatedAmount or notes to update'));
  }

  if (
    body.allocatedAmount !== undefined &&
    (Number.isNaN(Number(body.allocatedAmount)) || Number(body.allocatedAmount) < 0)
  ) {
    return next(new ApiError(400, 'allocatedAmount must be >= 0'));
  }

  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== 'string') {
    return next(new ApiError(400, 'notes must be a string or null'));
  }

  next();
}
