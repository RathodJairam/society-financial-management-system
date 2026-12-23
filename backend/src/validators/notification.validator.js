import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/roles.js';

const VALID_TARGET_ROLES = ['ALL', ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER, ROLES.RESIDENT];
const VALID_CATEGORIES = ['ALL', 'MAINTENANCE', 'PAYMENT', 'EXPENSE', 'APPROVAL', 'ANNOUNCEMENT', 'SYSTEM'];

export function validateNotificationIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid notification ID'));
  }
  req.params.id = id;
  next();
}

export function validatePaginationQuery(req, _res, next) {
  const { page, limit, category } = req.query || {};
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
  if (category !== undefined && category !== '') {
    const cat = String(category).trim().toUpperCase();
    if (!VALID_CATEGORIES.includes(cat)) {
      return next(new ApiError(400, `category must be one of: ${VALID_CATEGORIES.join(', ')}`));
    }
    req.query.category = cat;
  }
  next();
}

export function validateUpdatePreferences(req, _res, next) {
  const { inAppEnabled, emailEnabled, maintenanceReminders } = req.body || {};
  const boolFields = [
    ['inAppEnabled', inAppEnabled],
    ['emailEnabled', emailEnabled],
    ['maintenanceReminders', maintenanceReminders],
  ];

  for (const [name, val] of boolFields) {
    if (val !== undefined && typeof val !== 'boolean') {
      return next(new ApiError(400, `${name} must be a boolean`));
    }
  }

  if (
    inAppEnabled === undefined &&
    emailEnabled === undefined &&
    maintenanceReminders === undefined
  ) {
    return next(
      new ApiError(400, 'Provide at least one preference field: inAppEnabled, emailEnabled, or maintenanceReminders')
    );
  }

  next();
}

export function validateCreateAnnouncement(req, _res, next) {
  const { title, message, targetRole } = req.body || {};

  if (typeof title !== 'string' || title.trim() === '' || title.trim().length > 150) {
    return next(new ApiError(400, 'title is required (max 150 characters)'));
  }
  if (typeof message !== 'string' || message.trim() === '') {
    return next(new ApiError(400, 'message is required'));
  }
  const roleVal = targetRole === undefined ? 'ALL' : String(targetRole).trim().toUpperCase();
  if (!VALID_TARGET_ROLES.includes(roleVal)) {
    return next(new ApiError(400, `targetRole must be one of: ${VALID_TARGET_ROLES.join(', ')}`));
  }

  req.body.targetRole = roleVal;
  next();
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function validateDispatchReminders(req, _res, next) {
  const { referenceDate } = req.body || {};
  if (referenceDate !== undefined && referenceDate !== null && referenceDate !== '') {
    if (typeof referenceDate !== 'string' || !DATE_REGEX.test(referenceDate.trim())) {
      return next(new ApiError(400, 'referenceDate must be in YYYY-MM-DD format'));
    }
    const parsed = new Date(`${referenceDate.trim()}T10:00:00+05:30`);
    if (Number.isNaN(parsed.getTime())) {
      return next(new ApiError(400, 'Invalid referenceDate'));
    }
  }
  next();
}
