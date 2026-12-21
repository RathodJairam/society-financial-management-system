/**
 * Custom operational error with an HTTP status code and optional details.
 */
export class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    if (details !== null) {
      this.details = details;
    }
    Error.captureStackTrace(this, this.constructor);
  }
}
