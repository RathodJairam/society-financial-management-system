import { getCurrentUser, loginUser } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const result = await loginUser({
    ...req.body,
    ipAddress: req.ip || null,
  });
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: result,
  });
});

/**
 * GET /api/auth/me
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});
