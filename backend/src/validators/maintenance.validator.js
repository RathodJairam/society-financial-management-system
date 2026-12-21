import { ApiError } from '../utils/ApiError.js';

const VALID_PAYMENT_MODES = ['UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD'];
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?/;

export function validatePositiveIntParam(paramName) {
  return (req, _res, next) => {
    const val = Number(req.params[paramName]);
    if (!Number.isInteger(val) || val <= 0) {
      return next(new ApiError(400, `Invalid ${paramName}`));
    }
    req.params[paramName] = val;
    next();
  };
}

export function validateGenerateDues(req, _res, next) {
  const { billingYear, billingMonth } = req.body || {};
  const year = Number(billingYear);
  const month = Number(billingMonth);

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return next(new ApiError(400, 'billingYear must be a valid 4-digit year'));
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return next(new ApiError(400, 'billingMonth must be an integer between 1 and 12'));
  }

  next();
}

export function validateRecordPayment(req, _res, next) {
  const body = req.body || {};

  if ('status' in body || 'lateFee' in body || 'late_fee' in body || 'isLatePayment' in body) {
    return next(
      new ApiError(
        400,
        'Payment status and late fee are calculated automatically by the server and cannot be supplied by the client'
      )
    );
  }

  const { dueId, amountPaid, paymentMode, paymentDate, referenceNumber, remarks } = body;
  const missing = [];

  if (!Number.isInteger(Number(dueId)) || Number(dueId) <= 0) missing.push('dueId');
  if (amountPaid === undefined || Number.isNaN(Number(amountPaid)) || Number(amountPaid) <= 0) {
    missing.push('amountPaid');
  }
  if (typeof paymentMode !== 'string' || !VALID_PAYMENT_MODES.includes(paymentMode.toUpperCase())) {
    missing.push('paymentMode');
  }

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing field(s): ${missing.join(', ')}`, {
        missingFields: missing,
      })
    );
  }

  if (paymentDate !== undefined && (typeof paymentDate !== 'string' || !DATETIME_REGEX.test(paymentDate.trim()))) {
    return next(new ApiError(400, 'paymentDate must be in YYYY-MM-DD or YYYY-MM-DD HH:MM:SS format'));
  }

  if (referenceNumber !== undefined && referenceNumber !== null && typeof referenceNumber !== 'string') {
    return next(new ApiError(400, 'referenceNumber must be a string'));
  }

  if (remarks !== undefined && remarks !== null && typeof remarks !== 'string') {
    return next(new ApiError(400, 'remarks must be a string'));
  }

  next();
}

export function validateDateQueryRange(req, _res, next) {
  const { startDate, endDate } = req.query || {};
  if (startDate !== undefined && startDate !== '' && !DATE_ONLY_REGEX.test(String(startDate))) {
    return next(new ApiError(400, 'startDate must be in YYYY-MM-DD format'));
  }
  if (endDate !== undefined && endDate !== '' && !DATE_ONLY_REGEX.test(String(endDate))) {
    return next(new ApiError(400, 'endDate must be in YYYY-MM-DD format'));
  }
  next();
}
