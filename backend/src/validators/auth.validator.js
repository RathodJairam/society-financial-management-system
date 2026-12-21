import { ApiError } from '../utils/ApiError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates login request body (email and password).
 */
export function validateLogin(req, _res, next) {
  const { email, password } = req.body || {};

  const missing = [];
  if (typeof email !== 'string' || email.trim() === '') {
    missing.push('email');
  }
  if (typeof password !== 'string' || password === '') {
    missing.push('password');
  }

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

  next();
}
