import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import { findFamilyById } from '../models/family.model.js';
import {
  createMaintenanceDueRecord,
  createPaymentRecord,
  findActiveFamiliesForBilling,
  findBilledFamilyIdsForPeriod,
  findDueById,
  findDuplicatePaymentReference,
  findPaymentsByDueId,
  getFamilyMaintenanceTotals,
  getMaintenanceSummaryStats,
  listDefaulters,
  listDues,
  listPayments,
  updateDuePaymentTotals,
} from '../models/maintenance.model.js';
import { ApiError } from '../utils/ApiError.js';
import { getFinancialYear, getMonthlyDueDate } from '../utils/financialYear.js';
import { notifyMaintenancePaymentConfirmed } from './notification.service.js';
import { invalidateCacheByPrefix } from '../utils/memoryCache.js';
import { ROLES } from '../utils/roles.js';

const LATE_FEE_AMOUNT = 100.00;

function toDateOnlyString(dateVal) {
  if (!dateVal) return null;
  if (typeof dateVal === 'string') return dateVal.slice(0, 10);
  const year = dateVal.getFullYear();
  const month = String(dateVal.getMonth() + 1).padStart(2, '0');
  const day = String(dateVal.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toMySqlDateTime(input) {
  if (!input) {
    const now = new Date();
    return now.toISOString().slice(0, 19).replace('T', ' ');
  }
  const clean = input.trim().replace('T', ' ').replace('Z', '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return `${clean} 12:00:00`;
  }
  return clean.slice(0, 19);
}

function formatDue(row) {
  return {
    id: row.id,
    familyId: row.family_id,
    headName: row.head_name,
    phone: row.family_phone,
    flatId: row.flat_id,
    wing: row.wing,
    flatNumber: row.flat_number,
    billingYear: row.billing_year,
    billingMonth: row.billing_month,
    financialYear: row.financial_year,
    baseAmount: Number(row.base_amount),
    lateFee: Number(row.late_fee),
    paidAmount: Number(row.paid_amount),
    totalDue: Number(row.total_due),
    outstandingAmount: Number(row.outstanding_amount),
    dueDate: toDateOnlyString(row.due_date),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatPayment(row) {
  return {
    id: row.id,
    dueId: row.due_id,
    familyId: row.family_id,
    headName: row.head_name,
    wing: row.wing,
    flatNumber: row.flat_number,
    billingYear: row.billing_year,
    billingMonth: row.billing_month,
    financialYear: row.financial_year,
    amountPaid: Number(row.amount_paid),
    paymentDate: row.payment_date,
    paymentMode: row.payment_mode,
    referenceNumber: row.reference_number,
    isLatePayment: Boolean(row.is_late_payment),
    lateFeeIncluded: Number(row.late_fee_included),
    recordedBy: row.recorded_by,
    recordedByName: row.recorded_by_name,
    remarks: row.remarks,
    createdAt: row.created_at,
  };
}

/**
 * Generates monthly maintenance dues for all active families not yet billed for the period.
 */
export async function generateMonthlyDues({ billingYear, billingMonth }, actor) {
  const year = Number(billingYear);
  const month = Number(billingMonth);
  const financialYear = getFinancialYear(year, month);
  const dueDate = getMonthlyDueDate(year, month);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const activeFamilies = await findActiveFamiliesForBilling(connection);
    if (activeFamilies.length === 0) {
      throw new ApiError(400, 'No active families found to generate maintenance dues');
    }

    const alreadyBilled = await findBilledFamilyIdsForPeriod(year, month, connection);
    const createdIds = [];

    for (const fam of activeFamilies) {
      if (alreadyBilled.has(fam.family_id)) {
        continue;
      }
      const newDueId = await createMaintenanceDueRecord(
        {
          familyId: fam.family_id,
          flatId: fam.flat_id,
          billingYear: year,
          billingMonth: month,
          financialYear,
          baseAmount: Number(fam.monthly_maintenance_base),
          dueDate,
        },
        connection
      );
      createdIds.push(newDueId);
    }

    if (createdIds.length === 0) {
      throw new ApiError(
        409,
        `Maintenance dues for ${year}-${String(month).padStart(2, '0')} have already been generated for all active families`
      );
    }

    await createAuditLog(
      {
        userId: actor.id,
        action: 'MAINTENANCE_DUES_GENERATED',
        entityType: 'maintenance_dues',
        entityId: createdIds[0],
        newValues: {
          billingYear: year,
          billingMonth: month,
          financialYear,
          dueDate,
          generatedCount: createdIds.length,
          skippedCount: activeFamilies.length - createdIds.length,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    return {
      billingYear: year,
      billingMonth: month,
      financialYear,
      dueDate,
      generatedCount: createdIds.length,
      skippedCount: activeFamilies.length - createdIds.length,
      generatedDueIds: createdIds,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getDues(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const billingYear = query.billingYear ? Number(query.billingYear) : null;
  const billingMonth = query.billingMonth ? Number(query.billingMonth) : null;
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const status =
    typeof query.status === 'string' && query.status.trim() !== ''
      ? query.status.trim().toUpperCase()
      : null;

  const { rows, total } = await listDues({
    page,
    limit,
    billingYear,
    billingMonth,
    financialYear,
    status,
  });

  return {
    dues: rows.map(formatDue),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getDueDetails(id) {
  const due = await findDueById(id);
  if (!due) {
    throw new ApiError(404, 'Maintenance due not found');
  }
  const payments = await findPaymentsByDueId(id);
  return {
    due: formatDue(due),
    payments: payments.map((p) => ({
      id: p.id,
      dueId: p.due_id,
      familyId: p.family_id,
      amountPaid: Number(p.amount_paid),
      paymentDate: p.payment_date,
      paymentMode: p.payment_mode,
      referenceNumber: p.reference_number,
      isLatePayment: Boolean(p.is_late_payment),
      lateFeeIncluded: Number(p.late_fee_included),
      recordedBy: p.recorded_by,
      recordedByName: p.recorded_by_name,
      remarks: p.remarks,
      createdAt: p.created_at,
    })),
  };
}

export async function getFamilyDues(familyId, query, requestingUser) {
  const family = await findFamilyById(familyId);
  if (!family) {
    throw new ApiError(404, 'Family not found');
  }

  if (requestingUser.role === ROLES.RESIDENT && family.user_id !== requestingUser.id) {
    throw new ApiError(403, 'Forbidden: you can only view maintenance dues for your own family');
  }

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

  const [{ rows, total }, totals] = await Promise.all([
    listDues({
      page,
      limit,
      financialYear,
      status,
      familyId,
    }),
    getFamilyMaintenanceTotals(familyId, financialYear),
  ]);

  return {
    family: {
      id: family.id,
      headName: family.head_name,
      wing: family.wing,
      flatNumber: family.flat_number,
    },
    summary: {
      totalDue: Number(totals?.total_due || 0),
      totalPaid: Number(totals?.total_paid || 0),
      totalOutstanding: Number(totals?.total_outstanding || 0),
      totalLateFees: Number(totals?.total_late_fees || 0),
    },
    dues: rows.map(formatDue),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Lists payment history strictly for a specific family, enforcing RESIDENT ownership.
 */
export async function getFamilyPayments(familyId, query, requestingUser) {
  const family = await findFamilyById(familyId);
  if (!family) {
    throw new ApiError(404, 'Family not found');
  }

  if (requestingUser.role === ROLES.RESIDENT && family.user_id !== requestingUser.id) {
    throw new ApiError(403, 'Forbidden: you can only view payment history for your own family');
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

  const { rows, total } = await listPayments({
    page,
    limit,
    familyId,
    dueId: null,
    startDate: query.startDate ? String(query.startDate) : null,
    endDate: query.endDate ? String(query.endDate) : null,
    paymentMode: null,
  });

  return {
    family: {
      id: family.id,
      headName: family.head_name,
      wing: family.wing,
      flatNumber: family.flat_number,
    },
    payments: rows.map(formatPayment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Records a full or partial maintenance payment inside a row-locked transaction.
 */
export async function recordMaintenancePayment(
  { dueId, amountPaid, paymentDate, paymentMode, referenceNumber, remarks },
  actor
) {
  const id = Number(dueId);
  const paymentAmount = Number(Number(amountPaid).toFixed(2));
  const mode = paymentMode.trim().toUpperCase();
  const ref = referenceNumber ? referenceNumber.trim() : null;
  const mysqlPaymentDate = toMySqlDateTime(paymentDate);
  const paymentDay = mysqlPaymentDate.slice(0, 10);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Row-level lock prevents concurrent payments from racing on outstanding_amount
    const due = await findDueById(id, connection, true);
    if (!due) {
      throw new ApiError(404, 'Maintenance due not found');
    }

    if (ref) {
      const duplicateRef = await findDuplicatePaymentReference(id, ref, connection);
      if (duplicateRef) {
        throw new ApiError(409, `Duplicate payment reference number (${ref}) for this due`);
      }
    }

    if (due.status === 'PAID' || Number(due.outstanding_amount) <= 0) {
      throw new ApiError(400, 'This maintenance due is already fully paid');
    }

    const dueDateStr = toDateOnlyString(due.due_date);
    const isAfterDueDate = paymentDay > dueDateStr;
    const currentLateFee = Number(due.late_fee);

    let nextLateFee = currentLateFee;
    let lateFeeIncluded = 0.00;

    if (isAfterDueDate && currentLateFee === 0) {
      nextLateFee = LATE_FEE_AMOUNT;
      lateFeeIncluded = LATE_FEE_AMOUNT;
    }

    const effectiveTotalDue = Number((Number(due.base_amount) + nextLateFee).toFixed(2));
    const currentPaid = Number(due.paid_amount);
    const effectiveOutstanding = Number((effectiveTotalDue - currentPaid).toFixed(2));

    if (paymentAmount > effectiveOutstanding) {
      throw new ApiError(
        400,
        `Payment amount (${paymentAmount.toFixed(2)}) exceeds outstanding balance (${effectiveOutstanding.toFixed(2)})`
      );
    }

    const newPaidAmount = Number((currentPaid + paymentAmount).toFixed(2));
    const newStatus = newPaidAmount >= effectiveTotalDue ? 'PAID' : 'PARTIAL';

    const paymentId = await createPaymentRecord(
      {
        dueId: id,
        familyId: due.family_id,
        amountPaid: paymentAmount,
        paymentDate: mysqlPaymentDate,
        paymentMode: mode,
        referenceNumber: ref,
        isLatePayment: isAfterDueDate,
        lateFeeIncluded,
        recordedBy: actor.id,
        remarks: remarks ? remarks.trim() : null,
      },
      connection
    );

    await updateDuePaymentTotals(
      id,
      {
        lateFee: nextLateFee,
        paidAmount: newPaidAmount,
        status: newStatus,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'MAINTENANCE_PAYMENT_RECORDED',
        entityType: 'maintenance_payments',
        entityId: paymentId,
        oldValues: {
          dueId: id,
          paidAmount: currentPaid,
          lateFee: currentLateFee,
          status: due.status,
        },
        newValues: {
          dueId: id,
          amountPaid: paymentAmount,
          paidAmount: newPaidAmount,
          lateFee: nextLateFee,
          status: newStatus,
          paymentMode: mode,
          isLatePayment: isAfterDueDate,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    const updatedDue = await findDueById(id);
    const payments = await findPaymentsByDueId(id);
    const createdPayment = payments.find((p) => p.id === paymentId);

    const formattedDue = formatDue(updatedDue);
    const formattedPayment = createdPayment
      ? {
          id: createdPayment.id,
          dueId: createdPayment.due_id,
          familyId: createdPayment.family_id,
          amountPaid: Number(createdPayment.amount_paid),
          paymentDate: createdPayment.payment_date,
          paymentMode: createdPayment.payment_mode,
          referenceNumber: createdPayment.reference_number,
          isLatePayment: Boolean(createdPayment.is_late_payment),
          lateFeeIncluded: Number(createdPayment.late_fee_included),
          recordedBy: createdPayment.recorded_by,
          remarks: createdPayment.remarks,
        }
      : { id: paymentId, amountPaid: paymentAmount, paymentDate, paymentMode: mode };

    await notifyMaintenancePaymentConfirmed({ payment: formattedPayment, due: formattedDue });

    return {
      payment: formattedPayment,
      due: formattedDue,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getPayments(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const familyId = query.familyId ? Number(query.familyId) : null;
  const dueId = query.dueId ? Number(query.dueId) : null;
  const startDate = query.startDate ? String(query.startDate) : null;
  const endDate = query.endDate ? String(query.endDate) : null;
  const paymentMode =
    typeof query.paymentMode === 'string' && query.paymentMode.trim() !== ''
      ? query.paymentMode.trim().toUpperCase()
      : null;

  const { rows, total } = await listPayments({
    page,
    limit,
    familyId,
    dueId,
    startDate,
    endDate,
    paymentMode,
  });

  return {
    payments: rows.map(formatPayment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getMaintenanceSummary(query) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const billingYear = query.billingYear ? Number(query.billingYear) : null;
  const billingMonth = query.billingMonth ? Number(query.billingMonth) : null;

  const stats = await getMaintenanceSummaryStats({
    financialYear,
    billingYear,
    billingMonth,
  });

  return {
    filters: {
      financialYear,
      billingYear,
      billingMonth,
    },
    duesCount: Number(stats.dues_count || 0),
    totalBaseBilled: Number(stats.total_base_billed || 0),
    totalLateFees: Number(stats.total_late_fees || 0),
    totalBilled: Number(stats.total_billed || 0),
    totalCollected: Number(stats.total_collected || 0),
    totalOutstanding: Number(stats.total_outstanding || 0),
    statusCounts: {
      paid: Number(stats.paid_count || 0),
      partial: Number(stats.partial_count || 0),
      unpaid: Number(stats.unpaid_count || 0),
    },
  };
}

export async function getDefaulters(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;

  const { rows, total } = await listDefaulters({ page, limit, financialYear });

  return {
    defaulters: rows.map((row) => ({
      familyId: row.family_id,
      headName: row.head_name,
      phone: row.phone,
      email: row.email,
      flatId: row.flat_id,
      wing: row.wing,
      flatNumber: row.flat_number,
      unpaidDuesCount: Number(row.unpaid_dues_count),
      totalDue: Number(row.total_due),
      totalPaid: Number(row.total_paid),
      totalOutstanding: Number(row.total_outstanding),
      totalLateFees: Number(row.total_late_fees),
      oldestDueDate: toDateOnlyString(row.oldest_due_date),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
