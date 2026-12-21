/**
 * Wraps an async Express route/controller handler and forwards any thrown
 * error or rejected promise to the centralized error-handling middleware.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
