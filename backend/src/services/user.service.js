import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  countActiveAdmins,
  createUserRecord,
  findRoleByName,
  findUserByEmailExists,
  findUserByIdSafe,
  listUsers,
  updateUserProfile,
  updateUserRole,
  updateUserStatus,
} from '../models/user.model.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword } from '../utils/password.js';
import { ROLES } from '../utils/roles.js';

function formatUser(row) {
  return {
    id: row.id,
    roleId: row.role_id,
    role: row.role_name,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Creates a new user account (ADMIN only) and logs the operation.
 */
export async function createUser({ fullName, email, phone, password, role }, actor) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedRole = role.trim().toUpperCase();
  const cleanName = fullName.trim();
  const cleanPhone = phone ? phone.trim() : null;

  const roleRecord = await findRoleByName(normalizedRole);
  if (!roleRecord) {
    throw new ApiError(400, `Invalid role: ${normalizedRole}`);
  }

  const emailExists = await findUserByEmailExists(normalizedEmail);
  if (emailExists) {
    throw new ApiError(409, 'A user with this email already exists');
  }

  const passwordHash = await hashPassword(password);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const newUserId = await createUserRecord(
      {
        roleId: roleRecord.id,
        fullName: cleanName,
        email: normalizedEmail,
        phone: cleanPhone,
        passwordHash,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'USER_CREATED',
        entityType: 'users',
        entityId: newUserId,
        newValues: {
          fullName: cleanName,
          email: normalizedEmail,
          phone: cleanPhone,
          role: roleRecord.name,
          isActive: true,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const created = await findUserByIdSafe(newUserId);
    return formatUser(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Lists users with pagination and optional role/status filters.
 */
export async function getUsers(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const role = typeof query.role === 'string' && query.role.trim() !== ''
    ? query.role.trim().toUpperCase()
    : null;

  let isActive;
  if (query.isActive !== undefined && query.isActive !== '') {
    if (query.isActive === 'true' || query.isActive === '1') {
      isActive = true;
    } else if (query.isActive === 'false' || query.isActive === '0') {
      isActive = false;
    } else {
      throw new ApiError(400, 'isActive filter must be true or false');
    }
  }

  const { rows, total } = await listUsers({ page, limit, role, isActive });

  return {
    users: rows.map(formatUser),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Retrieves a single user by ID.
 */
export async function getUserById(id) {
  const user = await findUserByIdSafe(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return formatUser(user);
}

/**
 * Updates permitted profile fields (fullName, email, phone) with audit logging.
 */
export async function updateUser(id, payload, actor) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const existing = await findUserByIdSafe(id, connection);
    if (!existing) {
      throw new ApiError(404, 'User not found');
    }

    const nextFullName = payload.fullName !== undefined ? payload.fullName.trim() : existing.full_name;
    const nextEmail = payload.email !== undefined ? payload.email.trim().toLowerCase() : existing.email;
    const nextPhone =
      payload.phone !== undefined
        ? (payload.phone ? payload.phone.trim() : null)
        : existing.phone;

    if (nextEmail !== existing.email) {
      const emailExists = await findUserByEmailExists(nextEmail, id, connection);
      if (emailExists) {
        throw new ApiError(409, 'A user with this email already exists');
      }
    }

    await updateUserProfile(
      id,
      { fullName: nextFullName, email: nextEmail, phone: nextPhone },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'USER_UPDATED',
        entityType: 'users',
        entityId: id,
        oldValues: {
          fullName: existing.full_name,
          email: existing.email,
          phone: existing.phone,
        },
        newValues: {
          fullName: nextFullName,
          email: nextEmail,
          phone: nextPhone,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findUserByIdSafe(id);
    return formatUser(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Changes a user's role with last-active-ADMIN protection and audit logging.
 */
export async function changeUserRole(id, roleName, actor) {
  const normalizedRole = roleName.trim().toUpperCase();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const existing = await findUserByIdSafe(id, connection);
    if (!existing) {
      throw new ApiError(404, 'User not found');
    }

    const targetRole = await findRoleByName(normalizedRole, connection);
    if (!targetRole) {
      throw new ApiError(400, `Invalid role: ${normalizedRole}`);
    }

    if (existing.role_name === ROLES.ADMIN && Boolean(existing.is_active) && targetRole.name !== ROLES.ADMIN) {
      const adminCount = await countActiveAdmins(connection);
      if (adminCount <= 1) {
        throw new ApiError(400, 'Cannot change the role of the last active ADMIN');
      }
    }

    await updateUserRole(id, targetRole.id, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'USER_ROLE_CHANGED',
        entityType: 'users',
        entityId: id,
        oldValues: { role: existing.role_name },
        newValues: { role: targetRole.name },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findUserByIdSafe(id);
    return formatUser(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Activates or deactivates a user with last-active-ADMIN protection and audit logging.
 */
export async function changeUserStatus(id, isActive, actor) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const existing = await findUserByIdSafe(id, connection);
    if (!existing) {
      throw new ApiError(404, 'User not found');
    }

    if (!isActive && existing.role_name === ROLES.ADMIN && Boolean(existing.is_active)) {
      const adminCount = await countActiveAdmins(connection);
      if (adminCount <= 1) {
        throw new ApiError(400, 'Cannot deactivate the last active ADMIN');
      }
    }

    await updateUserStatus(id, isActive, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'USER_STATUS_CHANGED',
        entityType: 'users',
        entityId: id,
        oldValues: { isActive: Boolean(existing.is_active) },
        newValues: { isActive },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findUserByIdSafe(id);
    return formatUser(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
