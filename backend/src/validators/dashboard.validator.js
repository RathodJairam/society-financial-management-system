import { ApiError } from '../utils/ApiError.js';

const FY_REGEX = /^(\d{4})-(\d{4})$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_PAYMENT_STATUSES = ['PAID', 'PARTIAL', 'PENDING', 'OVERDUE'];
const VALID_TX_TYPES = ['ALL', 'MAINTENANCE_PAYMENT', 'RECORDED_EXPENSE'];

export function validateDashboardFilters(req, _res, next) {
  const { financialYear, startDate, endDate, categoryId, wing, paymentStatus, type } = req.query || {};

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
    return next(new ApiError(400, 'startDate must be less than or equal to endDate'));
  }

  if (categoryId !== undefined && categoryId !== '') {
    const catNum = Number(categoryId);
    if (!Number.isInteger(catNum) || catNum <= 0) {
      return next(new ApiError(400, 'categoryId must be a positive integer'));
    }
  }

  if (wing !== undefined && wing !== '' && typeof wing !== 'string') {
    return next(new ApiError(400, 'wing must be a valid string'));
  }

  if (paymentStatus !== undefined && paymentStatus !== '') {
    const normalized = String(paymentStatus).trim().toUpperCase();
    if (!VALID_PAYMENT_STATUSES.includes(normalized)) {
      return next(new ApiError(400, `paymentStatus must be one of: ${VALID_PAYMENT_STATUSES.join(', ')}`));
    }
  }

  if (type !== undefined && type !== '') {
    const normalizedType = String(type).trim().toUpperCase();
    if (!VALID_TX_TYPES.includes(normalizedType)) {
      return next(new ApiError(400, `type must be one of: ${VALID_TX_TYPES.join(', ')}`));
    }
  }

  next();
}
