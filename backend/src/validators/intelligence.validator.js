import { ApiError } from '../utils/ApiError.js';

const FY_REGEX = /^(\d{4})-(\d{4})$/;

export function validateIntelligenceQuery(req, _res, next) {
  const { financialYear } = req.query || {};
  if (financialYear !== undefined && financialYear !== '') {
    const match = FY_REGEX.exec(String(financialYear).trim());
    if (!match || Number(match[2]) !== Number(match[1]) + 1) {
      return next(new ApiError(400, "financialYear must be in 'YYYY-YYYY' April–March format"));
    }
    req.query.financialYear = String(financialYear).trim();
  }
  next();
}
