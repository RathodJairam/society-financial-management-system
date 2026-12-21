import { ApiError } from '../utils/ApiError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates :id route parameter as a positive integer.
 */
export function validateUserIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid user ID'));
  }
  req.params.id = id;
  next();
}

/**
 * Validates POST /api/users payload.
 */
export function validateCreateUser(req, _res, next) {
  const { fullName, email, phone, password, role } = req.body || {};
  const missing = [];

  if (typeof fullName !== 'string' || fullName.trim() === '') missing.push('fullName');
  if (typeof email !== 'string' || email.trim() === '') missing.push('email');
  if (typeof password !== 'string' || password === '') missing.push('password');
  if (typeof role !== 'string' || role.trim() === '') missing.push('role');

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Missing required field(s): ${missing.join(', ')}`, {
        missingFields: missing,
      })
    );
  }

  if (!EMAIL_REGEX.test(email.trim())) {
    return next(new ApiError(400, 'Please provide a valid email address'));
  }

  if (password.length < 8) {
    return next(new ApiError(400, 'Password must be at least 8 characters long'));
  }

  if (phone !== undefined && phone !== null && typeof phone !== 'string') {
    return next(new ApiError(400, 'Phone must be a string'));
  }

  next();
}

/**
 * Validates PUT /api/users/:id payload (profile fields only).
 */
export function validateUpdateUser(req, _res, next) {
  const body = req.body || {};

  if ('role' in body || 'roleId' in body || 'role_id' in body) {
    return next(
      new ApiError(400, 'Role cannot be changed via profile update. Use PATCH /api/users/:id/role.')
    );
  }

  if ('isActive' in body || 'is_active' in body) {
    return next(
      new ApiError(400, 'Status cannot be changed via profile update. Use PATCH /api/users/:id/status.')
    );
  }

  if ('password' in body || 'passwordHash' in body || 'password_hash' in body) {
    return next(new ApiError(400, 'Password cannot be updated via this endpoint'));
  }

  const hasAny =
    body.fullName !== undefined || body.email !== undefined || body.phone !== undefined;

  if (!hasAny) {
    return next(new ApiError(400, 'Provide at least one field to update: fullName, email, or phone'));
  }

  if (body.fullName !== undefined && (typeof body.fullName !== 'string' || body.fullName.trim() === '')) {
    return next(new ApiError(400, 'fullName must be a non-empty string'));
  }

  if (body.email !== undefined && (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim()))) {
    return next(new ApiError(400, 'Please provide a valid email address'));
  }

  if (body.phone !== undefined && body.phone !== null && typeof body.phone !== 'string') {
    return next(new ApiError(400, 'phone must be a string or null'));
  }

  next();
}

/**
 * Validates PATCH /api/users/:id/role payload.
 */
export function validateRoleUpdate(req, _res, next) {
  const { role } = req.body || {};
  if (typeof role !== 'string' || role.trim() === '') {
    return next(new ApiError(400, 'role is required'));
  }
  next();
}

/**
 * Validates PATCH /api/users/:id/status payload.
 */
export function validateStatusUpdate(req, _res, next) {
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return next(new ApiError(400, 'isActive must be a boolean (true or false)'));
  }
  next();
}
