import { ApiError } from '../utils/ApiError.js';

const FY_REGEX = /^(\d{4})-(\d{4})$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function validateDashboardFilters(req, _res, next) {
  const { financialYear, startDate, endDate } = req.query || {};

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

  next();
}
