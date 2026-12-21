import { config } from '../config/env.js';
import { findUserByEmail, findUserById, updateLastLogin } from '../models/auth.model.js';
import { ApiError } from '../utils/ApiError.js';
import { signAccessToken } from '../utils/jwt.js';
import { verifyPassword } from '../utils/password.js';

/**
 * Formats a user row into a safe API response object without password_hash.
 */
function sanitizeUser(user) {
  const family = user.family_id
    ? {
        id: user.family_id,
        flatId: user.flat_id,
        headName: user.family_head_name,
        residentType: user.resident_type,
        memberCount: user.member_count,
        moveInDate: user.move_in_date,
        wing: user.wing,
        flatNumber: user.flat_number,
        flatType: user.flat_type,
        floorNumber: user.floor_number,
      }
    : null;

  return {
    id: user.id,
    roleId: user.role_id,
    role: user.role_name,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    isActive: Boolean(user.is_active),
    lastLoginAt: user.last_login_at,
    createdAt: user.created_at,
    familyId: user.family_id || null,
    family,
  };
}

/**
 * Authenticates a user by email and password and issues a JWT access token.
 */
export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.is_active) {
    throw new ApiError(403, 'Account is deactivated. Please contact the society administrator.');
  }

  const isPasswordValid = await verifyPassword(password, user.password_hash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  await updateLastLogin(user.id);

  const token = signAccessToken({
    sub: user.id,
    role: user.role_name,
    email: user.email,
  });

  return {
    token,
    tokenType: 'Bearer',
    expiresIn: config.jwt.expiresIn,
    user: sanitizeUser(user),
  };
}

/**
 * Retrieves the currently authenticated user's profile.
 */
export async function getCurrentUser(userId) {
  const user = await findUserById(userId);

  if (!user || !user.is_active) {
    throw new ApiError(401, 'User account not found or inactive');
  }

  return sanitizeUser(user);
}
