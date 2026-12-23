import pool from '../config/db.js';
import {
  createActivityRecord,
  findActivityById,
  findDuplicateActivity,
  listActivities,
  updateActivityApproval,
  updateActivityLifecycleStatus,
  updateActivityRecord,
} from '../models/activity.model.js';
import { createAuditLog } from '../models/audit.model.js';
import { ApiError } from '../utils/ApiError.js';
import { getFinancialYear } from '../utils/financialYear.js';
import {
  notifyActivityDecision,
  notifyActivitySubmitted,
} from './notification.service.js';

function toDateOnlyString(val) {
  if (!val) return null;
  if (typeof val === 'string') return val.slice(0, 10);
  const y = val.getFullYear();
  const m = String(val.getMonth() + 1).padStart(2, '0');
  const d = String(val.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatActivity(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    activityDate: toDateOnlyString(row.activity_date),
    financialYear: row.financial_year,
    isCostRelated: Boolean(row.is_cost_related),
    estimatedCost: Number(row.estimated_cost),
    status: row.status,
    approvalStatus: row.approval_status,
    approvedBy: row.approved_by,
    approvedByName: row.approved_by_name,
    approvalRemarks: row.approval_remarks,
    approvedAt: row.approved_at,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createActivity(payload, actor) {
  const title = payload.title.trim();
  const description = payload.description ? payload.description.trim() : null;
  const activityDate = payload.activityDate;
  const isCostRelated = Boolean(payload.isCostRelated);
  const estimatedCost = isCostRelated ? Number(Number(payload.estimatedCost).toFixed(2)) : 0.00;

  const [y, m] = activityDate.split('-').map(Number);
  const financialYear = getFinancialYear(y, m);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const duplicate = await findDuplicateActivity(title, activityDate, null, connection);
    if (duplicate) {
      throw new ApiError(409, `Activity '${title}' on ${activityDate} already exists`);
    }

    const id = await createActivityRecord(
      {
        title,
        description,
        activityDate,
        financialYear,
        isCostRelated,
        estimatedCost,
        createdBy: actor.id,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'ACTIVITY_CREATED',
        entityType: 'activities',
        entityId: id,
        newValues: {
          title,
          activityDate,
          financialYear,
          isCostRelated,
          estimatedCost,
          approvalStatus: 'PENDING',
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const created = await findActivityById(id);
    const formatted = formatActivity(created);
    await notifyActivitySubmitted(formatted);
    return formatted;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getActivities(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const status =
    typeof query.status === 'string' && query.status.trim() !== ''
      ? query.status.trim().toUpperCase()
      : null;
  const approvalStatus =
    typeof query.approvalStatus === 'string' && query.approvalStatus.trim() !== ''
      ? query.approvalStatus.trim().toUpperCase()
      : null;

  let isCostRelated;
  if (query.isCostRelated !== undefined && query.isCostRelated !== '') {
    isCostRelated = query.isCostRelated === 'true' || query.isCostRelated === '1';
  }

  const { rows, total } = await listActivities({
    page,
    limit,
    financialYear,
    status,
    approvalStatus,
    isCostRelated,
  });

  return {
    activities: rows.map(formatActivity),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getActivityById(id) {
  const activity = await findActivityById(id);
  if (!activity) {
    throw new ApiError(404, 'Activity not found');
  }
  return formatActivity(activity);
}

export async function updateActivity(id, payload, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findActivityById(id, connection, true);
    if (!existing) {
      throw new ApiError(404, 'Activity not found');
    }

    if (existing.approval_status !== 'PENDING') {
      throw new ApiError(400, `Cannot update activity with approval status '${existing.approval_status}'`);
    }

    const nextTitle = payload.title !== undefined ? payload.title.trim() : existing.title;
    const nextDesc =
      payload.description !== undefined
        ? (payload.description ? payload.description.trim() : null)
        : existing.description;
    const nextDate =
      payload.activityDate !== undefined ? payload.activityDate : toDateOnlyString(existing.activity_date);
    const nextIsCost =
      payload.isCostRelated !== undefined ? Boolean(payload.isCostRelated) : Boolean(existing.is_cost_related);
    const nextCost =
      payload.estimatedCost !== undefined
        ? Number(Number(payload.estimatedCost).toFixed(2))
        : (nextIsCost ? Number(existing.estimated_cost) : 0.00);

    if (nextIsCost && nextCost <= 0) {
      throw new ApiError(400, 'estimatedCost must be greater than 0 for cost-related activities');
    }
    if (!nextIsCost && nextCost > 0) {
      throw new ApiError(400, 'Non-cost activities must have estimatedCost equal to 0');
    }

    if (nextTitle !== existing.title || nextDate !== toDateOnlyString(existing.activity_date)) {
      const duplicate = await findDuplicateActivity(nextTitle, nextDate, id, connection);
      if (duplicate) {
        throw new ApiError(409, `Activity '${nextTitle}' on ${nextDate} already exists`);
      }
    }

    const [y, m] = nextDate.split('-').map(Number);
    const nextFy = getFinancialYear(y, m);

    await updateActivityRecord(
      id,
      {
        title: nextTitle,
        description: nextDesc,
        activityDate: nextDate,
        financialYear: nextFy,
        isCostRelated: nextIsCost,
        estimatedCost: nextCost,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'ACTIVITY_UPDATED',
        entityType: 'activities',
        entityId: id,
        oldValues: {
          title: existing.title,
          activityDate: toDateOnlyString(existing.activity_date),
          estimatedCost: Number(existing.estimated_cost),
        },
        newValues: {
          title: nextTitle,
          activityDate: nextDate,
          estimatedCost: nextCost,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findActivityById(id);
    const formatted = formatActivity(updated);
    await notifyActivityDecision(formatted, decision, actor.id);
    return formatted;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function decideActivity(id, decision, remarks, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findActivityById(id, connection, true);
    if (!existing) {
      throw new ApiError(404, 'Activity not found');
    }

    if (existing.created_by === actor.id) {
      throw new ApiError(403, 'Creator cannot approve or reject their own activity');
    }

    if (existing.approval_status !== 'PENDING') {
      throw new ApiError(409, `Activity has already been processed (approvalStatus: ${existing.approval_status})`);
    }

    await updateActivityApproval(
      id,
      {
        approvalStatus: decision,
        approvedBy: actor.id,
        approvalRemarks: remarks ? remarks.trim() : null,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: decision === 'APPROVED' ? 'ACTIVITY_APPROVED' : 'ACTIVITY_REJECTED',
        entityType: 'activities',
        entityId: id,
        oldValues: { approvalStatus: 'PENDING' },
        newValues: { approvalStatus: decision, approvedBy: actor.id },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findActivityById(id);
    const formatted = formatActivity(updated);
    await notifyActivityDecision(formatted, decision, actor.id);
    return formatted;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function approveActivity(id, payload, actor) {
  return decideActivity(id, 'APPROVED', payload?.remarks, actor);
}

export async function rejectActivity(id, payload, actor) {
  return decideActivity(id, 'REJECTED', payload?.remarks, actor);
}

export async function changeActivityStatus(id, status, actor) {
  const nextStatus = status.trim().toUpperCase();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const existing = await findActivityById(id, connection, true);
    if (!existing) {
      throw new ApiError(404, 'Activity not found');
    }

    if (existing.approval_status !== 'APPROVED' && ['ONGOING', 'COMPLETED'].includes(nextStatus)) {
      throw new ApiError(400, `Only APPROVED activities can be marked as ${nextStatus}`);
    }

    await updateActivityLifecycleStatus(id, nextStatus, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'ACTIVITY_STATUS_CHANGED',
        entityType: 'activities',
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { status: nextStatus },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findActivityById(id);
    const formatted = formatActivity(updated);
    await notifyActivityDecision(formatted, decision, actor.id);
    return formatted;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Returns approved society activities with non-sensitive fields only
 * (safe for all authenticated roles including RESIDENT).
 */
export async function getApprovedSocietyActivities(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;

  const { rows, total } = await listActivities({
    page,
    limit,
    financialYear,
    status: null,
    approvalStatus: 'APPROVED',
    isCostRelated: undefined,
  });

  return {
    activities: rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      activityDate: toDateOnlyString(row.activity_date),
      financialYear: row.financial_year,
      status: row.status,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
