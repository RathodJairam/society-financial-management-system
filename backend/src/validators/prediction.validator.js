import { ApiError } from '../utils/ApiError.js';

const FY_REGEX = /^(\d{4})-(\d{4})$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_HORIZONS = [1, 3, 6];

export function validateHistoricalMonthlyQuery(req, _res, next) {
  const { financialYear, startDate, endDate, categoryId } = req.query || {};

  if (financialYear !== undefined && financialYear !== '') {
    const match = FY_REGEX.exec(String(financialYear).trim());
    if (!match || Number(match[2]) !== Number(match[1]) + 1) {
      return next(new ApiError(400, "financialYear must be in 'YYYY-YYYY' April–March format"));
    }
  }

  if (startDate !== undefined && startDate !== '' && !DATE_REGEX.test(String(startDate))) {
    return next(new ApiError(400, 'startDate must be in YYYY-MM-DD format'));
  }

  if (endDate !== undefined && endDate !== '' && !DATE_REGEX.test(String(endDate))) {
    return next(new ApiError(400, 'endDate must be in YYYY-MM-DD format'));
  }

  if (startDate && endDate && String(startDate) > String(endDate)) {
    return next(new ApiError(400, 'startDate must be on or before endDate'));
  }

  if (categoryId !== undefined && categoryId !== '') {
    const id = Number(categoryId);
    if (!Number.isInteger(id) || id <= 0) {
      return next(new ApiError(400, 'categoryId must be a positive integer'));
    }
  }

  next();
}

export function validateGeneratePrediction(req, _res, next) {
  const raw = req.body?.horizonMonths;
  const horizon = Number(raw);
  if (!Number.isInteger(horizon) || !VALID_HORIZONS.includes(horizon)) {
    return next(new ApiError(400, 'horizonMonths is required and must be one of 1, 3, or 6'));
  }
  req.body.horizonMonths = horizon;
  next();
}

export function validateLatestPredictionQuery(req, _res, next) {
  const { horizon } = req.query || {};
  if (horizon !== undefined && horizon !== '') {
    const num = Number(horizon);
    if (!Number.isInteger(num) || !VALID_HORIZONS.includes(num)) {
      return next(new ApiError(400, 'horizon must be one of 1, 3, or 6'));
    }
  }
  next();
}

export function validatePredictionHistoryQuery(req, _res, next) {
  const { page, limit } = req.query || {};
  if (page !== undefined && page !== '') {
    const p = Number(page);
    if (!Number.isInteger(p) || p <= 0) {
      return next(new ApiError(400, 'page must be a positive integer'));
    }
  }
  if (limit !== undefined && limit !== '') {
    const l = Number(limit);
    if (!Number.isInteger(l) || l <= 0 || l > 100) {
      return next(new ApiError(400, 'limit must be an integer between 1 and 100'));
    }
  }
  next();
}
