import { ApiError } from '../utils/ApiError.js';

const FY_REGEX = /^(\d{4})-(\d{4})$/;

export function validateYearlyComparisonQuery(req, _res, next) {
  const { financialYears, limit } = req.query || {};

  if (limit !== undefined && limit !== '') {
    const num = Number(limit);
    if (!Number.isInteger(num) || num < 1 || num > 6) {
      return next(new ApiError(400, 'limit must be an integer between 1 and 6'));
    }
  }

  if (financialYears !== undefined && financialYears !== '') {
    const list = String(financialYears)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (list.length > 6) {
      return next(new ApiError(400, 'At most 6 financialYears can be requested at once'));
    }

    for (const fy of list) {
      const match = FY_REGEX.exec(fy);
      if (!match || Number(match[2]) !== Number(match[1]) + 1) {
        return next(new ApiError(400, `Invalid financialYear '${fy}'. Expected April–March 'YYYY-YYYY'`));
      }
    }
  }

  next();
}
