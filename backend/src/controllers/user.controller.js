import {
  changeUserRole,
  changeUserStatus,
  createUser,
  getUserById,
  getUsers,
  updateUser,
} from '../services/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

/**
 * POST /api/users
 */
export const create = asyncHandler(async (req, res) => {
  const user = await createUser(req.body, getActor(req));
  res.status(201).json({
    success: true,
    message: 'User created successfully',
    data: { user },
  });
});

/**
 * GET /api/users
 */
export const list = asyncHandler(async (req, res) => {
  const result = await getUsers(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * GET /api/users/:id
 */
export const getById = asyncHandler(async (req, res) => {
  const user = await getUserById(req.params.id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * PUT /api/users/:id
 */
export const update = asyncHandler(async (req, res) => {
  const user = await updateUser(req.params.id, req.body, getActor(req));
  res.status(200).json({
    success: true,
    message: 'User updated successfully',
    data: { user },
  });
});

/**
 * PATCH /api/users/:id/role
 */
export const updateRole = asyncHandler(async (req, res) => {
  const user = await changeUserRole(req.params.id, req.body.role, getActor(req));
  res.status(200).json({
    success: true,
    message: 'User role updated successfully',
    data: { user },
  });
});

/**
 * PATCH /api/users/:id/status
 */
export const updateStatus = asyncHandler(async (req, res) => {
  const user = await changeUserStatus(req.params.id, req.body.isActive, getActor(req));
  res.status(200).json({
    success: true,
    message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
    data: { user },
  });
});
