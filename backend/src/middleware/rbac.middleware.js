import { createAuditLog } from '../models/audit.model.js';
import { findUserById } from '../models/auth.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ROLES } from '../utils/roles.js';

/**
 * Role-based authorization middleware.
 * Queries the user's current role and active status from MySQL so role changes
 * and account deactivations take effect immediately on subsequent requests.
 *
 * @param {...string} allowedRoles
 */
export function authorizeRoles(...allowedRoles) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user || !req.user.id) {
      throw new ApiError(401, 'Authentication required');
    }

    const user = await findUserById(req.user.id);
    if (!user || !user.is_active) {
      throw new ApiError(401, 'User account not found or deactivated');
    }

    // Sync req.user with the latest role from the database
    req.user.role = user.role_name;
    req.user.roleId = user.role_id;

    if (!allowedRoles.includes(user.role_name)) {
      await createAuditLog({
        userId: user.id,
        action: 'ACCESS_DENIED',
        entityType: 'rbac',
        entityId: user.id,
        newValues: {
          role: user.role_name,
          method: req.method,
          path: req.originalUrl,
        },
        ipAddress: req.ip || null,
      }).catch(() => {});
      throw new ApiError(403, 'Forbidden: you do not have permission to access this resource');
    }

    next();
  });
}

export const requireAdmin = authorizeRoles(ROLES.ADMIN);
export const requireTreasurer = authorizeRoles(ROLES.TREASURER);
export const requireCommitteeMember = authorizeRoles(ROLES.COMMITTEE_MEMBER);
export const requireAdminOrTreasurer = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER);
export const requireChecker = authorizeRoles(ROLES.ADMIN, ROLES.COMMITTEE_MEMBER);
