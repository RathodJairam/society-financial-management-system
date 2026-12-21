import { ApiError } from '../utils/ApiError.js';

/**
 * Reusable middleware to verify required fields exist and are non-empty on req[source].
 * @param {string[]} fields
 * @param {'body'|'query'|'params'} source
 */
export function requireFields(fields, source = 'body') {
  return (req, _res, next) => {
    const payload = req[source] || {};
    const missing = fields.filter((field) => {
      const value = payload[field];
      return value === undefined || value === null || String(value).trim() === '';
    });

    if (missing.length > 0) {
      return next(
        new ApiError(400, `Missing required field(s): ${missing.join(', ')}`, {
          missingFields: missing,
        })
      );
    }

    next();
  };
}
