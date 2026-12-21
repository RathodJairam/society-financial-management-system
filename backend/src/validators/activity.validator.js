import { ApiError } from '../utils/ApiError.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_LIFECYCLE_STATUS = ['PLANNED', 'ONGOING', 'COMPLETED', 'CANCELLED'];

export function validateActivityIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid activity ID'));
  }
  req.params.id = id;
  next();
}

export function validateCreateActivity(req, _res, next) {
  const { title, description, activityDate, isCostRelated, estimatedCost } = req.body || {};
  const missing = [];

  if (typeof title !== 'string' || title.trim() === '') missing.push('title');
  if (typeof activityDate !== 'string' || !DATE_REGEX.test(activityDate)) missing.push('activityDate');

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing field(s): ${missing.join(', ')}`, {
        missingFields: missing,
      })
    );
  }

  if (description !== undefined && description !== null && typeof description !== 'string') {
    return next(new ApiError(400, 'description must be a string'));
  }

  if (isCostRelated !== undefined && typeof isCostRelated !== 'boolean') {
    return next(new ApiError(400, 'isCostRelated must be a boolean'));
  }

  const costFlag = Boolean(isCostRelated);
  const costVal = estimatedCost !== undefined ? Number(estimatedCost) : 0;

  if (Number.isNaN(costVal) || costVal < 0) {
    return next(new ApiError(400, 'estimatedCost must be >= 0'));
  }
  if (costFlag && costVal <= 0) {
    return next(new ApiError(400, 'estimatedCost must be greater than 0 for cost-related activities'));
  }
  if (!costFlag && costVal > 0) {
    return next(new ApiError(400, 'Non-cost activities must have estimatedCost equal to 0'));
  }

  next();
}

export function validateUpdateActivity(req, _res, next) {
  const body = req.body || {};

  if ('status' in body || 'approvalStatus' in body || 'approval_status' in body || 'createdBy' in body) {
    return next(new ApiError(400, 'status, approvalStatus, and createdBy cannot be updated here'));
  }

  const allowed = ['title', 'description', 'activityDate', 'isCostRelated', 'estimatedCost'];
  if (!allowed.some((k) => body[k] !== undefined)) {
    return next(new ApiError(400, 'Provide at least one activity field to update'));
  }

  if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim() === '')) {
    return next(new ApiError(400, 'title must be a non-empty string'));
  }
  if (body.activityDate !== undefined && !DATE_REGEX.test(String(body.activityDate))) {
    return next(new ApiError(400, 'activityDate must be in YYYY-MM-DD format'));
  }
  if (body.isCostRelated !== undefined && typeof body.isCostRelated !== 'boolean') {
    return next(new ApiError(400, 'isCostRelated must be a boolean'));
  }
  if (body.estimatedCost !== undefined && (Number.isNaN(Number(body.estimatedCost)) || Number(body.estimatedCost) < 0)) {
    return next(new ApiError(400, 'estimatedCost must be >= 0'));
  }

  next();
}

export function validateActivityApprove(req, _res, next) {
  const { remarks } = req.body || {};
  if (remarks !== undefined && remarks !== null && typeof remarks !== 'string') {
    return next(new ApiError(400, 'remarks must be a string'));
  }
  next();
}

export function validateActivityReject(req, _res, next) {
  const { remarks } = req.body || {};
  if (typeof remarks !== 'string' || remarks.trim() === '') {
    return next(new ApiError(400, 'Rejection reason (remarks) is required when rejecting an activity'));
  }
  next();
}

export function validateActivityStatusUpdate(req, _res, next) {
  const { status } = req.body || {};
  if (typeof status !== 'string' || !VALID_LIFECYCLE_STATUS.includes(status.trim().toUpperCase())) {
    return next(new ApiError(400, `status must be one of: ${VALID_LIFECYCLE_STATUS.join(', ')}`));
  }
  next();
}
