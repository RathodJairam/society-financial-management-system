import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import { invalidateCacheByPrefix } from '../utils/memoryCache.js';
import {
  createApprovalRecord,
  createCategoryRecord,
  createExpenseRecord,
  createExpenseRequestRecord,
  createInvoiceRecord,
  createVendorRecord,
  findApprovalByRequestId,
  findCategoryById,
  findCategoryByName,
  findExpenseById,
  findExpenseRequestById,
  findVendorById,
  findVendorByNamePhone,
  getExpenseSummaryStats,
  listCategories,
  listExpenseRequests,
  listExpenses,
  listInvoicesByRequestId,
  listVendors,
  updateExpenseRequestRecord,
  updateExpenseRequestStatus,
} from '../models/expense.model.js';
import { ApiError } from '../utils/ApiError.js';
import { getFinancialYear } from '../utils/financialYear.js';
import {
  notifyExpenseRequestDecision,
  notifyExpenseRequestSubmitted,
} from './notification.service.js';

function toDateOnlyString(val) {
  if (!val) return null;
  if (typeof val === 'string') return val.slice(0, 10);
  const y = val.getFullYear();
  const m = String(val.getMonth() + 1).padStart(2, '0');
  const d = String(val.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatCategory(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatVendor(row) {
  return {
    id: row.id,
    name: row.name,
    serviceType: row.service_type,
    contactPerson: row.contact_person,
    phone: row.phone,
    email: row.email,
    gstNumber: row.gst_number,
    isRecurring: Boolean(row.is_recurring),
    recurringCycle: row.recurring_cycle,
    defaultAmount: row.default_amount !== null ? Number(row.default_amount) : null,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatRequest(row) {
  return {
    id: row.id,
    requestNumber: row.request_number,
    categoryId: row.category_id,
    categoryName: row.category_name,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    activityId: row.activity_id,
    requestedBy: row.requested_by,
    requestedByName: row.requested_by_name,
    title: row.title,
    description: row.description,
    amount: Number(row.amount),
    expenseDate: toDateOnlyString(row.expense_date),
    financialYear: row.financial_year,
    isRecurring: Boolean(row.is_recurring),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatInvoice(row) {
  return {
    id: row.id,
    expenseRequestId: row.expense_request_id,
    invoiceNumber: row.invoice_number,
    invoiceDate: toDateOnlyString(row.invoice_date),
    fileName: row.file_name,
    filePath: row.file_path,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    uploadedBy: row.uploaded_by,
    uploadedByName: row.uploaded_by_name,
    createdAt: row.created_at,
  };
}

function formatExpense(row) {
  return {
    id: row.id,
    expenseRequestId: row.expense_request_id,
    requestNumber: row.request_number,
    requestTitle: row.request_title,
    categoryId: row.category_id,
    categoryName: row.category_name,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    activityId: row.activity_id,
    paidBy: row.paid_by,
    paidByName: row.paid_by_name,
    amountPaid: Number(row.amount_paid),
    paymentDate: toDateOnlyString(row.payment_date),
    expenseYear: row.expense_year,
    expenseMonth: row.expense_month,
    financialYear: row.financial_year,
    paymentMode: row.payment_mode,
    paymentReference: row.payment_reference,
    isRecurring: Boolean(row.is_recurring),
    remarks: row.remarks,
    createdAt: row.created_at,
  };
}

// ----------------------------------------------------------------------------
// Categories & Vendors
// ----------------------------------------------------------------------------

export async function getCategories() {
  const rows = await listCategories();
  return rows.map(formatCategory);
}

export async function createCategory({ name, description }, actor) {
  const cleanName = name.trim();
  const existing = await findCategoryByName(cleanName);
  if (existing) {
    throw new ApiError(409, `Expense category '${cleanName}' already exists`);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const id = await createCategoryRecord({ name: cleanName, description }, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'EXPENSE_CATEGORY_CREATED',
        entityType: 'expense_categories',
        entityId: id,
        newValues: { name: cleanName, description: description || null },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const rows = await listCategories();
    const created = rows.find((r) => r.id === id);
    return formatCategory(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getVendors(query) {
  let isActive;
  if (query.isActive !== undefined && query.isActive !== '') {
    isActive = query.isActive === 'true' || query.isActive === '1';
  }
  const rows = await listVendors({ isActive });
  return rows.map(formatVendor);
}

export async function createVendor(payload, actor) {
  const cleanData = {
    name: payload.name.trim(),
    serviceType: payload.serviceType.trim(),
    contactPerson: payload.contactPerson ? payload.contactPerson.trim() : null,
    phone: payload.phone.trim(),
    email: payload.email ? payload.email.trim().toLowerCase() : null,
    gstNumber: payload.gstNumber ? payload.gstNumber.trim().toUpperCase() : null,
    isRecurring: Boolean(payload.isRecurring),
    recurringCycle: payload.recurringCycle ? String(payload.recurringCycle).toUpperCase() : 'NONE',
    defaultAmount: payload.defaultAmount !== undefined && payload.defaultAmount !== null
      ? Number(payload.defaultAmount)
      : null,
  };

  const duplicate = await findVendorByNamePhone(cleanData.name, cleanData.phone);
  if (duplicate) {
    throw new ApiError(409, `Vendor '${cleanData.name}' with phone '${cleanData.phone}' already exists`);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const id = await createVendorRecord(cleanData, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'VENDOR_CREATED',
        entityType: 'vendors',
        entityId: id,
        newValues: { name: cleanData.name, serviceType: cleanData.serviceType },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const rows = await listVendors();
    const created = rows.find((r) => r.id === id);
    return formatVendor(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// ----------------------------------------------------------------------------
// Expense Requests
// ----------------------------------------------------------------------------

function generateRequestNumber(expenseDate) {
  const year = expenseDate.slice(0, 4);
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `REQ-${year}-${rand}`;
}

export async function createExpenseRequest(payload, actor) {
  const categoryId = Number(payload.categoryId);
  const vendorId = payload.vendorId ? Number(payload.vendorId) : null;
  const activityId = payload.activityId ? Number(payload.activityId) : null;
  const title = payload.title.trim();
  const description = payload.description ? payload.description.trim() : null;
  const amount = Number(Number(payload.amount).toFixed(2));
  const expenseDate = payload.expenseDate;
  const isRecurring = Boolean(payload.isRecurring);

  const [y, m] = expenseDate.split('-').map(Number);
  const financialYear = getFinancialYear(y, m);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const category = await findCategoryById(categoryId, connection);
    if (!category || !category.is_active) {
      throw new ApiError(404, 'Expense category not found or inactive');
    }

    if (vendorId) {
      const vendor = await findVendorById(vendorId, connection);
      if (!vendor || !vendor.is_active) {
        throw new ApiError(404, 'Vendor not found or inactive');
      }
    }

    const requestNumber = generateRequestNumber(expenseDate);
    const id = await createExpenseRequestRecord(
      {
        requestNumber,
        categoryId,
        vendorId,
        activityId,
        requestedBy: actor.id,
        title,
        description,
        amount,
        expenseDate,
        financialYear,
        isRecurring,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'EXPENSE_REQUEST_CREATED',
        entityType: 'expense_requests',
        entityId: id,
        newValues: {
          requestNumber,
          categoryId,
          vendorId,
          title,
          amount,
          expenseDate,
          financialYear,
          status: 'PENDING',
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    const created = await findExpenseRequestById(id);
    const formatted = formatRequest(created);
    await notifyExpenseRequestSubmitted(formatted);
    return formatted;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getExpenseRequests(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const status =
    typeof query.status === 'string' && query.status.trim() !== ''
      ? query.status.trim().toUpperCase()
      : null;
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const categoryId = query.categoryId ? Number(query.categoryId) : null;

  const { rows, total } = await listExpenseRequests({
    page,
    limit,
    status,
    financialYear,
    categoryId,
  });

  return {
    requests: rows.map(formatRequest),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getExpenseRequestDetails(id) {
  const request = await findExpenseRequestById(id);
  if (!request) {
    throw new ApiError(404, 'Expense request not found');
  }
  const invoices = await listInvoicesByRequestId(id);
  const approval = await findApprovalByRequestId(id);

  return {
    request: formatRequest(request),
    invoices: invoices.map(formatInvoice),
    approval: approval
      ? {
          id: approval.id,
          checkerId: approval.checker_id,
          checkerName: approval.checker_name,
          decision: approval.decision,
          remarks: approval.remarks,
          decidedAt: approval.decided_at,
        }
      : null,
  };
}

export async function updateExpenseRequest(id, payload, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findExpenseRequestById(id, connection, true);
    if (!existing) {
      throw new ApiError(404, 'Expense request not found');
    }
    if (existing.status !== 'PENDING') {
      throw new ApiError(400, `Cannot update expense request with status '${existing.status}'`);
    }

    const nextCategoryId = payload.categoryId !== undefined ? Number(payload.categoryId) : existing.category_id;
    const nextVendorId =
      payload.vendorId !== undefined
        ? (payload.vendorId ? Number(payload.vendorId) : null)
        : existing.vendor_id;
    const nextActivityId =
      payload.activityId !== undefined
        ? (payload.activityId ? Number(payload.activityId) : null)
        : existing.activity_id;
    const nextTitle = payload.title !== undefined ? payload.title.trim() : existing.title;
    const nextDescription =
      payload.description !== undefined
        ? (payload.description ? payload.description.trim() : null)
        : existing.description;
    const nextAmount =
      payload.amount !== undefined ? Number(Number(payload.amount).toFixed(2)) : Number(existing.amount);
    const nextExpenseDate =
      payload.expenseDate !== undefined ? payload.expenseDate : toDateOnlyString(existing.expense_date);
    const nextIsRecurring =
      payload.isRecurring !== undefined ? Boolean(payload.isRecurring) : Boolean(existing.is_recurring);

    const [y, m] = nextExpenseDate.split('-').map(Number);
    const nextFy = getFinancialYear(y, m);

    const category = await findCategoryById(nextCategoryId, connection);
    if (!category || !category.is_active) {
      throw new ApiError(404, 'Expense category not found or inactive');
    }
    if (nextVendorId) {
      const vendor = await findVendorById(nextVendorId, connection);
      if (!vendor || !vendor.is_active) {
        throw new ApiError(404, 'Vendor not found or inactive');
      }
    }

    await updateExpenseRequestRecord(
      id,
      {
        categoryId: nextCategoryId,
        vendorId: nextVendorId,
        activityId: nextActivityId,
        title: nextTitle,
        description: nextDescription,
        amount: nextAmount,
        expenseDate: nextExpenseDate,
        financialYear: nextFy,
        isRecurring: nextIsRecurring,
      },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'EXPENSE_REQUEST_UPDATED',
        entityType: 'expense_requests',
        entityId: id,
        oldValues: {
          title: existing.title,
          amount: Number(existing.amount),
          categoryId: existing.category_id,
        },
        newValues: {
          title: nextTitle,
          amount: nextAmount,
          categoryId: nextCategoryId,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const updated = await findExpenseRequestById(id);
    return formatRequest(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// ----------------------------------------------------------------------------
// Invoices
// ----------------------------------------------------------------------------

export async function attachInvoice(expenseRequestId, payload, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const request = await findExpenseRequestById(expenseRequestId, connection);
    if (!request) {
      throw new ApiError(404, 'Expense request not found');
    }

    const invoiceData = {
      expenseRequestId,
      invoiceNumber: payload.invoiceNumber.trim(),
      invoiceDate: payload.invoiceDate,
      fileName: payload.fileName.trim(),
      filePath: payload.filePath.trim(),
      mimeType: payload.mimeType.trim(),
      fileSizeBytes: Number(payload.fileSizeBytes),
      uploadedBy: actor.id,
    };

    const invoiceId = await createInvoiceRecord(invoiceData, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'INVOICE_ATTACHED',
        entityType: 'invoices',
        entityId: invoiceId,
        newValues: {
          expenseRequestId,
          invoiceNumber: invoiceData.invoiceNumber,
          fileName: invoiceData.fileName,
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    const invoices = await listInvoicesByRequestId(expenseRequestId);
    const created = invoices.find((i) => i.id === invoiceId);
    return formatInvoice(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getRequestInvoices(expenseRequestId) {
  const request = await findExpenseRequestById(expenseRequestId);
  if (!request) {
    throw new ApiError(404, 'Expense request not found');
  }
  const rows = await listInvoicesByRequestId(expenseRequestId);
  return rows.map(formatInvoice);
}

// ----------------------------------------------------------------------------
// Maker-Checker Approval & Expense Disbursement
// ----------------------------------------------------------------------------

async function decideExpenseRequest(id, decision, remarks, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const request = await findExpenseRequestById(id, connection, true);
    if (!request) {
      throw new ApiError(404, 'Expense request not found');
    }

    if (request.requested_by === actor.id) {
      throw new ApiError(403, 'Maker cannot approve or reject their own expense request');
    }

    const existingApproval = await findApprovalByRequestId(id, connection);
    if (existingApproval || request.status !== 'PENDING') {
      throw new ApiError(409, `Expense request has already been processed (status: ${request.status})`);
    }

    const approvalId = await createApprovalRecord(
      {
        expenseRequestId: id,
        checkerId: actor.id,
        decision,
        remarks: remarks ? remarks.trim() : null,
      },
      connection
    );

    await updateExpenseRequestStatus(id, decision, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: decision === 'APPROVED' ? 'EXPENSE_REQUEST_APPROVED' : 'EXPENSE_REQUEST_REJECTED',
        entityType: 'expense_approvals',
        entityId: approvalId,
        oldValues: { status: 'PENDING' },
        newValues: { expenseRequestId: id, decision, checkerId: actor.id },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    const details = await getExpenseRequestDetails(id);
    await notifyExpenseRequestDecision(details.request, decision, remarks, actor.id);
    return details;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function approveExpenseRequest(id, payload, actor) {
  return decideExpenseRequest(id, 'APPROVED', payload?.remarks, actor);
}

export async function rejectExpenseRequest(id, payload, actor) {
  return decideExpenseRequest(id, 'REJECTED', payload?.remarks, actor);
}

export async function recordExpensePayment(requestId, payload, actor) {
  const paymentDate = payload.paymentDate;
  const paymentMode = payload.paymentMode.trim().toUpperCase();
  const paymentReference = payload.paymentReference ? payload.paymentReference.trim() : null;
  const remarks = payload.remarks ? payload.remarks.trim() : null;

  const [expenseYear, expenseMonth] = paymentDate.split('-').map(Number);
  const financialYear = getFinancialYear(expenseYear, expenseMonth);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const request = await findExpenseRequestById(requestId, connection, true);
    if (!request) {
      throw new ApiError(404, 'Expense request not found');
    }

    if (request.status === 'PAID') {
      throw new ApiError(409, 'Expense has already been recorded for this request');
    }

    if (request.status !== 'APPROVED') {
      throw new ApiError(
        400,
        `Only APPROVED expense requests can be recorded as actual paid expenses (current status: ${request.status})`
      );
    }

    const amountPaid = payload.amountPaid !== undefined
      ? Number(Number(payload.amountPaid).toFixed(2))
      : Number(request.amount);

    const expenseId = await createExpenseRecord(
      {
        expenseRequestId: requestId,
        categoryId: request.category_id,
        vendorId: request.vendor_id,
        activityId: request.activity_id,
        paidBy: actor.id,
        amountPaid,
        paymentDate,
        expenseYear,
        expenseMonth,
        financialYear,
        paymentMode,
        paymentReference,
        isRecurring: Boolean(request.is_recurring),
        remarks,
      },
      connection
    );

    await updateExpenseRequestStatus(requestId, 'PAID', connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'EXPENSE_RECORDED',
        entityType: 'expenses',
        entityId: expenseId,
        oldValues: { status: 'APPROVED' },
        newValues: {
          expenseRequestId: requestId,
          amountPaid,
          paymentDate,
          financialYear,
          paymentMode,
          status: 'PAID',
        },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    const created = await findExpenseById(expenseId);
    return formatExpense(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// ----------------------------------------------------------------------------
// Expense Records & Reports
// ----------------------------------------------------------------------------

export async function getExpenses(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const categoryId = query.categoryId ? Number(query.categoryId) : null;
  const vendorId = query.vendorId ? Number(query.vendorId) : null;
  const expenseYear = query.expenseYear ? Number(query.expenseYear) : null;
  const expenseMonth = query.expenseMonth ? Number(query.expenseMonth) : null;
  const startDate = query.startDate ? String(query.startDate) : null;
  const endDate = query.endDate ? String(query.endDate) : null;

  const { rows, total } = await listExpenses({
    page,
    limit,
    financialYear,
    categoryId,
    vendorId,
    expenseYear,
    expenseMonth,
    startDate,
    endDate,
  });

  return {
    expenses: rows.map(formatExpense),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getExpenseById(id) {
  const expense = await findExpenseById(id);
  if (!expense) {
    throw new ApiError(404, 'Expense record not found');
  }
  return formatExpense(expense);
}

export async function getExpenseSummary(query) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const expenseYear = query.expenseYear ? Number(query.expenseYear) : null;
  const expenseMonth = query.expenseMonth ? Number(query.expenseMonth) : null;
  const startDate = query.startDate ? String(query.startDate) : null;
  const endDate = query.endDate ? String(query.endDate) : null;

  const { approvedTotals, totals, byCategory, byVendor, byFinancialYear } = await getExpenseSummaryStats({
    financialYear,
    expenseYear,
    expenseMonth,
    startDate,
    endDate,
  });

  return {
    filters: { financialYear, expenseYear, expenseMonth, startDate, endDate },
    approvedRequestCount: Number(approvedTotals.approved_count || 0),
    totalApprovedExpenses: Number(approvedTotals.total_approved_expenses || 0),
    expenseCount: Number(totals.expense_count || 0),
    totalRecordedExpenses: Number(totals.total_paid_expenses || 0),
    totalPaidExpenses: Number(totals.total_paid_expenses || 0),
    byCategory: byCategory.map((c) => ({
      categoryId: c.category_id,
      categoryName: c.category_name,
      expenseCount: Number(c.expense_count),
      totalAmount: Number(c.total_amount),
    })),
    byVendor: byVendor.map((v) => ({
      vendorId: v.vendor_id,
      vendorName: v.vendor_name,
      expenseCount: Number(v.expense_count),
      totalAmount: Number(v.total_amount),
    })),
    byFinancialYear: byFinancialYear.map((fy) => ({
      financialYear: fy.financial_year,
      expenseCount: Number(fy.expense_count),
      totalAmount: Number(fy.total_amount),
    })),
  };
}
