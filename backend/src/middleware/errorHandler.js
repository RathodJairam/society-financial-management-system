/**
 * Middleware to handle unmatched routes (404 Not Found).
 */
export function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Global error-handling middleware.
 */
export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isDev = process.env.NODE_ENV !== 'production';

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(req?.requestId && { requestId: req.requestId }),
    ...(err.details && { details: err.details }),
    ...(isDev && { stack: err.stack }),
  });
}
