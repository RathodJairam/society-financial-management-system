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

export const VALID_REPORT_TYPES = [
  'SUMMARY',
  'INCOME',
  'EXPENSE',
  'MAINTENANCE_COLLECTION',
  'OUTSTANDING_PAYMENTS',
  'EXPENSE_CATEGORY',
  'MONTHLY',
  'ANNUAL',
  'BUDGET_VS_ACTUAL',
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_PAYMENT_STATUSES = ['PAID', 'PARTIAL', 'PENDING', 'OVERDUE'];

export function validateReportQuery(req, _res, next) {
  const { reportType, financialYear, startDate, endDate, month, categoryId, paymentStatus, page, limit } =
    req.query || {};

  if (reportType !== undefined && reportType !== '') {
    const rt = String(reportType).trim().toUpperCase();
    if (!VALID_REPORT_TYPES.includes(rt)) {
      return next(new ApiError(400, `reportType must be one of: ${VALID_REPORT_TYPES.join(', ')}`));
    }
    req.query.reportType = rt;
  }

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

  if (month !== undefined && month !== '') {
    const m = Number(month);
    if (!Number.isInteger(m) || m < 1 || m > 12) {
      return next(new ApiError(400, 'month must be an integer between 1 and 12'));
    }
  }

  if (categoryId !== undefined && categoryId !== '') {
    const c = Number(categoryId);
    if (!Number.isInteger(c) || c <= 0) {
      return next(new ApiError(400, 'categoryId must be a positive integer'));
    }
  }

  if (paymentStatus !== undefined && paymentStatus !== '') {
    const ps = String(paymentStatus).trim().toUpperCase();
    if (!VALID_PAYMENT_STATUSES.includes(ps)) {
      return next(new ApiError(400, `paymentStatus must be one of: ${VALID_PAYMENT_STATUSES.join(', ')}`));
    }
  }

  if (page !== undefined && page !== '' && (!Number.isInteger(Number(page)) || Number(page) <= 0)) {
    return next(new ApiError(400, 'page must be a positive integer'));
  }
  if (
    limit !== undefined &&
    limit !== '' &&
    (!Number.isInteger(Number(limit)) || Number(limit) <= 0 || Number(limit) > 500)
  ) {
    return next(new ApiError(400, 'limit must be between 1 and 500'));
  }

  next();
}
