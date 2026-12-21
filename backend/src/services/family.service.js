import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  createFamilyRecord,
  findActiveFamilyByFlatId,
  findFamilyById,
  findFamilyByUserId,
  listFamilies,
  updateFamilyRecord,
  updateFamilyStatus,
} from '../models/family.model.js';
import { findFlatById, updateFlatOccupancy } from '../models/flat.model.js';
import { findUserByIdSafe } from '../models/user.model.js';
import { ApiError } from '../utils/ApiError.js';

function formatFamily(row) {
  return {
    id: row.id,
    flatId: row.flat_id,
    wing: row.wing,
    flatNumber: row.flat_number,
    userId: row.user_id,
    headName: row.head_name,
    phone: row.phone,
    email: row.email,
    memberCount: row.member_count,
    residentType: row.resident_type,
    moveInDate: row.move_in_date,
    moveOutDate: row.move_out_date,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getOccupancyForResidentType(residentType) {
  return residentType === 'TENANT' ? 'OCCUPIED_TENANT' : 'OCCUPIED_OWNER';
}

export async function createFamily(payload, actor) {
  const flatId = Number(payload.flatId);
  const userId = payload.userId ? Number(payload.userId) : null;
  const headName = payload.headName.trim();
  const phone = payload.phone.trim();
  const email = payload.email ? payload.email.trim().toLowerCase() : null;
  const memberCount = payload.memberCount !== undefined ? Number(payload.memberCount) : 1;
  const residentType = payload.residentType ? String(payload.residentType).toUpperCase() : 'OWNER';
  const moveInDate = payload.moveInDate;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const flat = await findFlatById(flatId, connection);
    if (!flat) {
      throw new ApiError(404, 'Target flat not found');
    }

    const activeOccupant = await findActiveFamilyByFlatId(flatId, null, connection);
    if (activeOccupant) {
      throw new ApiError(409, `Flat ${flat.wing}-${flat.flat_number} already has an active family assigned`);
    }

    if (userId) {
      const user = await findUserByIdSafe(userId, connection);
      if (!user) {
        throw new ApiError(404, 'Linked user account not found');
      }
      const alreadyLinked = await findFamilyByUserId(userId, null, connection);
      if (alreadyLinked) {
        throw new ApiError(409, 'This user account is already linked to another family');
      }
    }

    const newId = await createFamilyRecord(
      { flatId, userId, headName, phone, email, memberCount, residentType, moveInDate },
      connection
    );

    const nextOccupancy = getOccupancyForResidentType(residentType);
    await updateFlatOccupancy(flatId, nextOccupancy, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'FAMILY_CREATED',
        entityType: 'families',
        entityId: newId,
        newValues: {
          flatId,
          userId,
          headName,
          phone,
          email,
          memberCount,
          residentType,
          moveInDate,
          isActive: true,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const created = await findFamilyById(newId);
    return formatFamily(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getFamilies(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const flatId = query.flatId ? Number(query.flatId) : null;
  if (query.flatId !== undefined && (!Number.isInteger(flatId) || flatId <= 0)) {
    throw new ApiError(400, 'flatId filter must be a positive integer');
  }

  const residentType =
    typeof query.residentType === 'string' && query.residentType.trim() !== ''
      ? query.residentType.trim().toUpperCase()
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

  const { rows, total } = await listFamilies({ page, limit, flatId, residentType, isActive });

  return {
    families: rows.map(formatFamily),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getFamilyById(id) {
  const family = await findFamilyById(id);
  if (!family) {
    throw new ApiError(404, 'Family not found');
  }
  return formatFamily(family);
}

export async function updateFamily(id, payload, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findFamilyById(id, connection);
    if (!existing) {
      throw new ApiError(404, 'Family not found');
    }

    const nextFlatId = payload.flatId !== undefined ? Number(payload.flatId) : existing.flat_id;
    const nextUserId =
      payload.userId !== undefined
        ? (payload.userId ? Number(payload.userId) : null)
        : existing.user_id;
    const nextHeadName = payload.headName !== undefined ? payload.headName.trim() : existing.head_name;
    const nextPhone = payload.phone !== undefined ? payload.phone.trim() : existing.phone;
    const nextEmail =
      payload.email !== undefined
        ? (payload.email ? payload.email.trim().toLowerCase() : null)
        : existing.email;
    const nextMemberCount =
      payload.memberCount !== undefined ? Number(payload.memberCount) : existing.member_count;
    const nextResidentType =
      payload.residentType !== undefined
        ? String(payload.residentType).toUpperCase()
        : existing.resident_type;
    const nextMoveInDate = payload.moveInDate !== undefined ? payload.moveInDate : existing.move_in_date;
    const nextMoveOutDate =
      payload.moveOutDate !== undefined ? payload.moveOutDate : existing.move_out_date;

    if (nextFlatId !== existing.flat_id) {
      const targetFlat = await findFlatById(nextFlatId, connection);
      if (!targetFlat) {
        throw new ApiError(404, 'Target flat not found');
      }
      if (Boolean(existing.is_active)) {
        const occupied = await findActiveFamilyByFlatId(nextFlatId, id, connection);
        if (occupied) {
          throw new ApiError(409, 'Target flat already has an active family assigned');
        }
      }
    }

    if (nextUserId && nextUserId !== existing.user_id) {
      const user = await findUserByIdSafe(nextUserId, connection);
      if (!user) {
        throw new ApiError(404, 'Linked user account not found');
      }
      const alreadyLinked = await findFamilyByUserId(nextUserId, id, connection);
      if (alreadyLinked) {
        throw new ApiError(409, 'This user account is already linked to another family');
      }
    }

    await updateFamilyRecord(
      id,
      {
        flatId: nextFlatId,
        userId: nextUserId,
        headName: nextHeadName,
        phone: nextPhone,
        email: nextEmail,
        memberCount: nextMemberCount,
        residentType: nextResidentType,
        moveInDate: nextMoveInDate,
        moveOutDate: nextMoveOutDate,
      },
      connection
    );

    if (Boolean(existing.is_active)) {
      if (nextFlatId !== existing.flat_id) {
        await updateFlatOccupancy(existing.flat_id, 'VACANT', connection);
      }
      await updateFlatOccupancy(nextFlatId, getOccupancyForResidentType(nextResidentType), connection);
    }

    await createAuditLog(
      {
        userId: actor.id,
        action: 'FAMILY_UPDATED',
        entityType: 'families',
        entityId: id,
        oldValues: {
          flatId: existing.flat_id,
          userId: existing.user_id,
          headName: existing.head_name,
          phone: existing.phone,
          email: existing.email,
          memberCount: existing.member_count,
          residentType: existing.resident_type,
        },
        newValues: {
          flatId: nextFlatId,
          userId: nextUserId,
          headName: nextHeadName,
          phone: nextPhone,
          email: nextEmail,
          memberCount: nextMemberCount,
          residentType: nextResidentType,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findFamilyById(id);
    return formatFamily(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function changeFamilyStatus(id, isActive, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findFamilyById(id, connection);
    if (!existing) {
      throw new ApiError(404, 'Family not found');
    }

    if (isActive) {
      const otherActive = await findActiveFamilyByFlatId(existing.flat_id, id, connection);
      if (otherActive) {
        throw new ApiError(409, 'Flat already has another active family assigned');
      }
      await updateFamilyStatus(id, true, null, connection);
      await updateFlatOccupancy(
        existing.flat_id,
        getOccupancyForResidentType(existing.resident_type),
        connection
      );
    } else {
      const moveOutDate = existing.move_out_date || new Date().toISOString().slice(0, 10);
      await updateFamilyStatus(id, false, moveOutDate, connection);
      const otherActive = await findActiveFamilyByFlatId(existing.flat_id, id, connection);
      if (!otherActive) {
        await updateFlatOccupancy(existing.flat_id, 'VACANT', connection);
      }
    }

    await createAuditLog(
      {
        userId: actor.id,
        action: 'FAMILY_STATUS_CHANGED',
        entityType: 'families',
        entityId: id,
        oldValues: { isActive: Boolean(existing.is_active) },
        newValues: { isActive },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findFamilyById(id);
    return formatFamily(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
