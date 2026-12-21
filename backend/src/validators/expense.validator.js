import { ApiError } from '../utils/ApiError.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_CYCLES = ['NONE', 'MONTHLY', 'QUARTERLY', 'YEARLY'];
const VALID_PAYMENT_MODES = ['BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'CARD'];

export function validateExpenseIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid ID parameter'));
  }
  req.params.id = id;
  next();
}

export function validateCreateCategory(req, _res, next) {
  const { name, description } = req.body || {};
  if (typeof name !== 'string' || name.trim() === '') {
    return next(new ApiError(400, 'Category name is required'));
  }
  if (description !== undefined && description !== null && typeof description !== 'string') {
    return next(new ApiError(400, 'description must be a string'));
  }
  next();
}

export function validateCreateVendor(req, _res, next) {
  const { name, serviceType, phone, email, recurringCycle, defaultAmount } = req.body || {};
  const missing = [];

  if (typeof name !== 'string' || name.trim() === '') missing.push('name');
  if (typeof serviceType !== 'string' || serviceType.trim() === '') missing.push('serviceType');
  if (typeof phone !== 'string' || phone.trim() === '') missing.push('phone');

  if (missing.length > 0) {
    return next(new ApiError(400, `Missing required field(s): ${missing.join(', ')}`, { missingFields: missing }));
  }

  if (email !== undefined && email !== null && email !== '' && !EMAIL_REGEX.test(String(email).trim())) {
    return next(new ApiError(400, 'Please provide a valid vendor email'));
  }

  if (recurringCycle !== undefined && !VALID_CYCLES.includes(String(recurringCycle).toUpperCase())) {
    return next(new ApiError(400, `recurringCycle must be one of: ${VALID_CYCLES.join(', ')}`));
  }

  if (
    defaultAmount !== undefined &&
    defaultAmount !== null &&
    (Number.isNaN(Number(defaultAmount)) || Number(defaultAmount) < 0)
  ) {
    return next(new ApiError(400, 'defaultAmount must be >= 0'));
  }

  next();
}

export function validateCreateExpenseRequest(req, _res, next) {
  const { categoryId, vendorId, activityId, title, amount, expenseDate } = req.body || {};
  const missing = [];

  if (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0) missing.push('categoryId');
  if (typeof title !== 'string' || title.trim() === '') missing.push('title');
  if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) missing.push('amount');
  if (typeof expenseDate !== 'string' || !DATE_REGEX.test(expenseDate)) missing.push('expenseDate');

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing field(s): ${missing.join(', ')}`, { missingFields: missing })
    );
  }

  if (vendorId !== undefined && vendorId !== null && (!Number.isInteger(Number(vendorId)) || Number(vendorId) <= 0)) {
    return next(new ApiError(400, 'vendorId must be a positive integer or null'));
  }
  if (activityId !== undefined && activityId !== null && (!Number.isInteger(Number(activityId)) || Number(activityId) <= 0)) {
    return next(new ApiError(400, 'activityId must be a positive integer or null'));
  }

  next();
}

export function validateUpdateExpenseRequest(req, _res, next) {
  const body = req.body || {};

  if ('status' in body || 'requestedBy' in body || 'requested_by' in body) {
    return next(new ApiError(400, 'status and requestedBy cannot be modified directly'));
  }

  const allowed = ['categoryId', 'vendorId', 'activityId', 'title', 'description', 'amount', 'expenseDate', 'isRecurring'];
  if (!allowed.some((k) => body[k] !== undefined)) {
    return next(new ApiError(400, 'Provide at least one field to update'));
  }

  if (body.categoryId !== undefined && (!Number.isInteger(Number(body.categoryId)) || Number(body.categoryId) <= 0)) {
    return next(new ApiError(400, 'categoryId must be a positive integer'));
  }
  if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim() === '')) {
    return next(new ApiError(400, 'title must be a non-empty string'));
  }
  if (body.amount !== undefined && (Number.isNaN(Number(body.amount)) || Number(body.amount) <= 0)) {
    return next(new ApiError(400, 'amount must be greater than 0'));
  }
  if (body.expenseDate !== undefined && !DATE_REGEX.test(String(body.expenseDate))) {
    return next(new ApiError(400, 'expenseDate must be in YYYY-MM-DD format'));
  }

  next();
}

export function validateAttachInvoice(req, _res, next) {
  const { invoiceNumber, invoiceDate, fileName, filePath, mimeType, fileSizeBytes } = req.body || {};
  const missing = [];

  if (typeof invoiceNumber !== 'string' || invoiceNumber.trim() === '') missing.push('invoiceNumber');
  if (typeof invoiceDate !== 'string' || !DATE_REGEX.test(invoiceDate)) missing.push('invoiceDate');
  if (typeof fileName !== 'string' || fileName.trim() === '') missing.push('fileName');
  if (typeof filePath !== 'string' || filePath.trim() === '') missing.push('filePath');
  if (typeof mimeType !== 'string' || mimeType.trim() === '') missing.push('mimeType');
  if (!Number.isInteger(Number(fileSizeBytes)) || Number(fileSizeBytes) <= 0) missing.push('fileSizeBytes');

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing invoice field(s): ${missing.join(', ')}`, { missingFields: missing })
    );
  }

  next();
}

export function validateApprovalDecision(req, _res, next) {
  const { remarks } = req.body || {};
  if (remarks !== undefined && remarks !== null && typeof remarks !== 'string') {
    return next(new ApiError(400, 'remarks must be a string'));
  }
  next();
}

export function validateRejectDecision(req, _res, next) {
  const { remarks } = req.body || {};
  if (typeof remarks !== 'string' || remarks.trim() === '') {
    return next(new ApiError(400, 'Rejection reason (remarks) is required when rejecting a request'));
  }
  next();
}

export function validateDateRangeQuery(req, _res, next) {
  const { startDate, endDate } = req.query || {};
  if (startDate !== undefined && startDate !== '' && !DATE_REGEX.test(String(startDate))) {
    return next(new ApiError(400, 'startDate must be in YYYY-MM-DD format'));
  }
  if (endDate !== undefined && endDate !== '' && !DATE_REGEX.test(String(endDate))) {
    return next(new ApiError(400, 'endDate must be in YYYY-MM-DD format'));
  }
  next();
}

export function validateRecordExpensePayment(req, _res, next) {
  const { paymentDate, paymentMode, amountPaid, paymentReference, remarks } = req.body || {};
  const missing = [];

  if (typeof paymentDate !== 'string' || !DATE_REGEX.test(paymentDate)) missing.push('paymentDate');
  if (typeof paymentMode !== 'string' || !VALID_PAYMENT_MODES.includes(paymentMode.toUpperCase())) {
    missing.push('paymentMode');
  }

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing field(s): ${missing.join(', ')}`, { missingFields: missing })
    );
  }

  if (amountPaid !== undefined && (Number.isNaN(Number(amountPaid)) || Number(amountPaid) <= 0)) {
    return next(new ApiError(400, 'amountPaid must be greater than 0'));
  }
  if (paymentReference !== undefined && paymentReference !== null && typeof paymentReference !== 'string') {
    return next(new ApiError(400, 'paymentReference must be a string'));
  }
  if (remarks !== undefined && remarks !== null && typeof remarks !== 'string') {
    return next(new ApiError(400, 'remarks must be a string'));
  }

  next();
}
