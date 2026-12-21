import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  createFlatRecord,
  findFlatById,
  findFlatByWingNumberExists,
  listFlats,
  updateFlatRecord,
} from '../models/flat.model.js';
import { ApiError } from '../utils/ApiError.js';

function formatFlat(row) {
  return {
    id: row.id,
    wing: row.wing,
    flatNumber: row.flat_number,
    floorNumber: row.floor_number,
    flatType: row.flat_type,
    areaSqft: Number(row.area_sqft),
    monthlyMaintenanceBase: Number(row.monthly_maintenance_base),
    occupancyStatus: row.occupancy_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createFlat(payload, actor) {
  const wing = payload.wing.trim().toUpperCase();
  const flatNumber = payload.flatNumber.trim().toUpperCase();
  const floorNumber = Number(payload.floorNumber);
  const flatType = payload.flatType ? String(payload.flatType).toUpperCase() : '2BHK';
  const areaSqft = Number(payload.areaSqft);
  const monthlyMaintenanceBase = Number(payload.monthlyMaintenanceBase);
  const occupancyStatus = payload.occupancyStatus
    ? String(payload.occupancyStatus).toUpperCase()
    : 'VACANT';

  const exists = await findFlatByWingNumberExists(wing, flatNumber);
  if (exists) {
    throw new ApiError(409, `Flat ${wing}-${flatNumber} already exists`);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const newId = await createFlatRecord(
      { wing, flatNumber, floorNumber, flatType, areaSqft, monthlyMaintenanceBase, occupancyStatus },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'FLAT_CREATED',
        entityType: 'flats',
        entityId: newId,
        newValues: {
          wing,
          flatNumber,
          floorNumber,
          flatType,
          areaSqft,
          monthlyMaintenanceBase,
          occupancyStatus,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const created = await findFlatById(newId);
    return formatFlat(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getFlats(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const occupancyStatus =
    typeof query.occupancyStatus === 'string' && query.occupancyStatus.trim() !== ''
      ? query.occupancyStatus.trim().toUpperCase()
      : null;
  const wing =
    typeof query.wing === 'string' && query.wing.trim() !== ''
      ? query.wing.trim().toUpperCase()
      : null;
  const flatType =
    typeof query.flatType === 'string' && query.flatType.trim() !== ''
      ? query.flatType.trim().toUpperCase()
      : null;

  const { rows, total } = await listFlats({ page, limit, occupancyStatus, wing, flatType });

  return {
    flats: rows.map(formatFlat),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getFlatById(id) {
  const flat = await findFlatById(id);
  if (!flat) {
    throw new ApiError(404, 'Flat not found');
  }
  return formatFlat(flat);
}

export async function updateFlat(id, payload, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findFlatById(id, connection);
    if (!existing) {
      throw new ApiError(404, 'Flat not found');
    }

    const nextWing = payload.wing !== undefined ? payload.wing.trim().toUpperCase() : existing.wing;
    const nextFlatNumber =
      payload.flatNumber !== undefined ? payload.flatNumber.trim().toUpperCase() : existing.flat_number;
    const nextFloor =
      payload.floorNumber !== undefined ? Number(payload.floorNumber) : existing.floor_number;
    const nextFlatType =
      payload.flatType !== undefined ? String(payload.flatType).toUpperCase() : existing.flat_type;
    const nextArea =
      payload.areaSqft !== undefined ? Number(payload.areaSqft) : Number(existing.area_sqft);
    const nextMaint =
      payload.monthlyMaintenanceBase !== undefined
        ? Number(payload.monthlyMaintenanceBase)
        : Number(existing.monthly_maintenance_base);
    const nextOccupancy =
      payload.occupancyStatus !== undefined
        ? String(payload.occupancyStatus).toUpperCase()
        : existing.occupancy_status;

    if (nextWing !== existing.wing || nextFlatNumber !== existing.flat_number) {
      const duplicate = await findFlatByWingNumberExists(nextWing, nextFlatNumber, id, connection);
      if (duplicate) {
        throw new ApiError(409, `Flat ${nextWing}-${nextFlatNumber} already exists`);
      }
    }

    await updateFlatRecord(
      id,
      {
        wing: nextWing,
        flatNumber: nextFlatNumber,
        floorNumber: nextFloor,
        flatType: nextFlatType,
        areaSqft: nextArea,
        monthlyMaintenanceBase: nextMaint,
        occupancyStatus: nextOccupancy,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'FLAT_UPDATED',
        entityType: 'flats',
        entityId: id,
        oldValues: {
          wing: existing.wing,
          flatNumber: existing.flat_number,
          floorNumber: existing.floor_number,
          flatType: existing.flat_type,
          areaSqft: Number(existing.area_sqft),
          monthlyMaintenanceBase: Number(existing.monthly_maintenance_base),
          occupancyStatus: existing.occupancy_status,
        },
        newValues: {
          wing: nextWing,
          flatNumber: nextFlatNumber,
          floorNumber: nextFloor,
          flatType: nextFlatType,
          areaSqft: nextArea,
          monthlyMaintenanceBase: nextMaint,
          occupancyStatus: nextOccupancy,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findFlatById(id);
    return formatFlat(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
