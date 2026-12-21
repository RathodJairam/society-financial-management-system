import pool from '../config/db.js';

// ----------------------------------------------------------------------------
// Categories & Vendors
// ----------------------------------------------------------------------------

export async function listCategories(connection = pool) {
  const [rows] = await connection.query(
    `SELECT id, name, description, is_active, created_at, updated_at
     FROM expense_categories
     ORDER BY name ASC`
  );
  return rows;
}

export async function findCategoryById(id, connection = pool) {
  const [rows] = await connection.query(
    'SELECT id, name, description, is_active FROM expense_categories WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

export async function findCategoryByName(name, connection = pool) {
  const [rows] = await connection.query(
    'SELECT id, name FROM expense_categories WHERE name = ? LIMIT 1',
    [name]
  );
  return rows[0] || null;
}

export async function createCategoryRecord({ name, description }, connection = pool) {
  const [result] = await connection.query(
    'INSERT INTO expense_categories (name, description, is_active) VALUES (?, ?, TRUE)',
    [name, description || null]
  );
  return result.insertId;
}

export async function listVendors({ isActive } = {}, connection = pool) {
  const hasFilter = typeof isActive === 'boolean';
  const whereClause = hasFilter ? 'WHERE is_active = ?' : '';
  const params = hasFilter ? [isActive ? 1 : 0] : [];

  const [rows] = await connection.query(
    `SELECT id, name, service_type, contact_person, phone, email, gst_number,
            is_recurring, recurring_cycle, default_amount, is_active, created_at, updated_at
     FROM vendors
     ${whereClause}
     ORDER BY name ASC`,
    params
  );
  return rows;
}

export async function findVendorById(id, connection = pool) {
  const [rows] = await connection.query(
    'SELECT id, name, service_type, is_active FROM vendors WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

export async function findVendorByNamePhone(name, phone, connection = pool) {
  const [rows] = await connection.query(
    'SELECT id FROM vendors WHERE name = ? AND phone = ? LIMIT 1',
    [name, phone]
  );
  return rows[0] || null;
}

export async function createVendorRecord(
  { name, serviceType, contactPerson, phone, email, gstNumber, isRecurring, recurringCycle, defaultAmount },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO vendors
       (name, service_type, contact_person, phone, email, gst_number, is_recurring, recurring_cycle, default_amount, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
    [
      name,
      serviceType,
      contactPerson || null,
      phone,
      email || null,
      gstNumber || null,
      isRecurring ? 1 : 0,
      recurringCycle,
      defaultAmount ?? null,
    ]
  );
  return result.insertId;
}

// ----------------------------------------------------------------------------
// Expense Requests
// ----------------------------------------------------------------------------

const REQUEST_SELECT = `
  er.id,
  er.request_number,
  er.category_id,
  ec.name AS category_name,
  er.vendor_id,
  v.name AS vendor_name,
  er.activity_id,
  er.requested_by,
  u.full_name AS requested_by_name,
  er.title,
  er.description,
  er.amount,
  er.expense_date,
  er.financial_year,
  er.is_recurring,
  er.status,
  er.created_at,
  er.updated_at
`;

export async function createExpenseRequestRecord(
  { requestNumber, categoryId, vendorId, activityId, requestedBy, title, description, amount, expenseDate, financialYear, isRecurring },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO expense_requests
       (request_number, category_id, vendor_id, activity_id, requested_by, title, description, amount, expense_date, financial_year, is_recurring, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [
      requestNumber,
      categoryId,
      vendorId || null,
      activityId || null,
      requestedBy,
      title,
      description || null,
      amount,
      expenseDate,
      financialYear,
      isRecurring ? 1 : 0,
    ]
  );
  return result.insertId;
}

export async function findExpenseRequestById(id, connection = pool, forUpdate = false) {
  const lock = forUpdate ? 'FOR UPDATE' : '';
  const [rows] = await connection.query(
    `SELECT ${REQUEST_SELECT}
     FROM expense_requests er
     INNER JOIN expense_categories ec ON er.category_id = ec.id
     LEFT JOIN vendors v ON er.vendor_id = v.id
     INNER JOIN users u ON er.requested_by = u.id
     WHERE er.id = ?
     LIMIT 1
     ${lock}`,
    [id]
  );
  return rows[0] || null;
}

export async function listExpenseRequests({ page, limit, status, financialYear, categoryId }) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('er.status = ?');
    params.push(status);
  }
  if (financialYear) {
    conditions.push('er.financial_year = ?');
    params.push(financialYear);
  }
  if (categoryId) {
    conditions.push('er.category_id = ?');
    params.push(categoryId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM expense_requests er ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${REQUEST_SELECT}
     FROM expense_requests er
     INNER JOIN expense_categories ec ON er.category_id = ec.id
     LEFT JOIN vendors v ON er.vendor_id = v.id
     INNER JOIN users u ON er.requested_by = u.id
     ${whereClause}
     ORDER BY er.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

export async function updateExpenseRequestRecord(
  id,
  { categoryId, vendorId, activityId, title, description, amount, expenseDate, financialYear, isRecurring },
  connection = pool
) {
  await connection.query(
    `UPDATE expense_requests
     SET category_id = ?,
         vendor_id = ?,
         activity_id = ?,
         title = ?,
         description = ?,
         amount = ?,
         expense_date = ?,
         financial_year = ?,
         is_recurring = ?
     WHERE id = ?`,
    [
      categoryId,
      vendorId || null,
      activityId || null,
      title,
      description || null,
      amount,
      expenseDate,
      financialYear,
      isRecurring ? 1 : 0,
      id,
    ]
  );
}

export async function updateExpenseRequestStatus(id, status, connection = pool) {
  await connection.query('UPDATE expense_requests SET status = ? WHERE id = ?', [status, id]);
}

// ----------------------------------------------------------------------------
// Invoices
// ----------------------------------------------------------------------------

export async function createInvoiceRecord(
  { expenseRequestId, invoiceNumber, invoiceDate, fileName, filePath, mimeType, fileSizeBytes, uploadedBy },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO invoices
       (expense_request_id, invoice_number, invoice_date, file_name, file_path, mime_type, file_size_bytes, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [expenseRequestId, invoiceNumber, invoiceDate, fileName, filePath, mimeType, fileSizeBytes, uploadedBy]
  );
  return result.insertId;
}

export async function listInvoicesByRequestId(expenseRequestId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT i.id, i.expense_request_id, i.invoice_number, i.invoice_date,
            i.file_name, i.file_path, i.mime_type, i.file_size_bytes,
            i.uploaded_by, u.full_name AS uploaded_by_name, i.created_at
     FROM invoices i
     INNER JOIN users u ON i.uploaded_by = u.id
     WHERE i.expense_request_id = ?
     ORDER BY i.id ASC`,
    [expenseRequestId]
  );
  return rows;
}

// ----------------------------------------------------------------------------
// Approvals & Expenses
// ----------------------------------------------------------------------------

export async function findApprovalByRequestId(expenseRequestId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT ea.id, ea.expense_request_id, ea.checker_id, u.full_name AS checker_name,
            ea.decision, ea.remarks, ea.decided_at
     FROM expense_approvals ea
     INNER JOIN users u ON ea.checker_id = u.id
     WHERE ea.expense_request_id = ?
     LIMIT 1`,
    [expenseRequestId]
  );
  return rows[0] || null;
}

export async function createApprovalRecord(
  { expenseRequestId, checkerId, decision, remarks },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO expense_approvals (expense_request_id, checker_id, decision, remarks, decided_at)
     VALUES (?, ?, ?, ?, NOW())`,
    [expenseRequestId, checkerId, decision, remarks || null]
  );
  return result.insertId;
}

export async function createExpenseRecord(
  {
    expenseRequestId,
    categoryId,
    vendorId,
    activityId,
    paidBy,
    amountPaid,
    paymentDate,
    expenseYear,
    expenseMonth,
    financialYear,
    paymentMode,
    paymentReference,
    isRecurring,
    remarks,
  },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO expenses
       (expense_request_id, category_id, vendor_id, activity_id, paid_by, amount_paid, payment_date,
        expense_year, expense_month, financial_year, payment_mode, payment_reference, is_recurring, remarks)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      expenseRequestId,
      categoryId,
      vendorId || null,
      activityId || null,
      paidBy,
      amountPaid,
      paymentDate,
      expenseYear,
      expenseMonth,
      financialYear,
      paymentMode,
      paymentReference || null,
      isRecurring ? 1 : 0,
      remarks || null,
    ]
  );
  return result.insertId;
}

const EXPENSE_SELECT = `
  e.id,
  e.expense_request_id,
  er.request_number,
  er.title AS request_title,
  e.category_id,
  ec.name AS category_name,
  e.vendor_id,
  v.name AS vendor_name,
  e.activity_id,
  e.paid_by,
  u.full_name AS paid_by_name,
  e.amount_paid,
  e.payment_date,
  e.expense_year,
  e.expense_month,
  e.financial_year,
  e.payment_mode,
  e.payment_reference,
  e.is_recurring,
  e.remarks,
  e.created_at
`;

export async function findExpenseById(id, connection = pool) {
  const [rows] = await connection.query(
    `SELECT ${EXPENSE_SELECT}
     FROM expenses e
     INNER JOIN expense_requests er ON e.expense_request_id = er.id
     INNER JOIN expense_categories ec ON e.category_id = ec.id
     LEFT JOIN vendors v ON e.vendor_id = v.id
     INNER JOIN users u ON e.paid_by = u.id
     WHERE e.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function listExpenses({
  page,
  limit,
  financialYear,
  categoryId,
  vendorId,
  expenseYear,
  expenseMonth,
  startDate,
  endDate,
}) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push('e.financial_year = ?');
    params.push(financialYear);
  }
  if (categoryId) {
    conditions.push('e.category_id = ?');
    params.push(categoryId);
  }
  if (vendorId) {
    conditions.push('e.vendor_id = ?');
    params.push(vendorId);
  }
  if (expenseYear) {
    conditions.push('e.expense_year = ?');
    params.push(expenseYear);
  }
  if (expenseMonth) {
    conditions.push('e.expense_month = ?');
    params.push(expenseMonth);
  }
  if (startDate) {
    conditions.push('e.payment_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('e.payment_date <= ?');
    params.push(endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM expenses e ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${EXPENSE_SELECT}
     FROM expenses e
     INNER JOIN expense_requests er ON e.expense_request_id = er.id
     INNER JOIN expense_categories ec ON e.category_id = ec.id
     LEFT JOIN vendors v ON e.vendor_id = v.id
     INNER JOIN users u ON e.paid_by = u.id
     ${whereClause}
     ORDER BY e.payment_date DESC, e.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

export async function getExpenseSummaryStats({ financialYear, expenseYear, expenseMonth, startDate, endDate }) {
  const conditions = [];
  const params = [];
  const reqConditions = ["er.status IN ('APPROVED', 'PAID')"];
  const reqParams = [];

  if (financialYear) {
    conditions.push('e.financial_year = ?');
    params.push(financialYear);
    reqConditions.push('er.financial_year = ?');
    reqParams.push(financialYear);
  }
  if (expenseYear) {
    conditions.push('e.expense_year = ?');
    params.push(expenseYear);
    reqConditions.push('YEAR(er.expense_date) = ?');
    reqParams.push(expenseYear);
  }
  if (expenseMonth) {
    conditions.push('e.expense_month = ?');
    params.push(expenseMonth);
    reqConditions.push('MONTH(er.expense_date) = ?');
    reqParams.push(expenseMonth);
  }
  if (startDate) {
    conditions.push('e.payment_date >= ?');
    params.push(startDate);
    reqConditions.push('er.expense_date >= ?');
    reqParams.push(startDate);
  }
  if (endDate) {
    conditions.push('e.payment_date <= ?');
    params.push(endDate);
    reqConditions.push('er.expense_date <= ?');
    reqParams.push(endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const reqWhereClause = `WHERE ${reqConditions.join(' AND ')}`;

  const [approvedRows] = await pool.query(
    `SELECT
       COUNT(*) AS approved_count,
       COALESCE(SUM(er.amount), 0.00) AS total_approved_expenses
     FROM expense_requests er
     ${reqWhereClause}`,
    reqParams
  );

  const [totalsRows] = await pool.query(
    `SELECT
       COUNT(*) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_paid_expenses
     FROM expenses e
     ${whereClause}`,
    params
  );

  const [byCategory] = await pool.query(
    `SELECT
       ec.id AS category_id,
       ec.name AS category_name,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     INNER JOIN expense_categories ec ON e.category_id = ec.id
     ${whereClause}
     GROUP BY ec.id, ec.name
     ORDER BY total_amount DESC`,
    params
  );

  const [byVendor] = await pool.query(
    `SELECT
       v.id AS vendor_id,
       COALESCE(v.name, 'Unassigned / Direct') AS vendor_name,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     LEFT JOIN vendors v ON e.vendor_id = v.id
     ${whereClause}
     GROUP BY v.id, v.name
     ORDER BY total_amount DESC`,
    params
  );

  const [byFinancialYear] = await pool.query(
    `SELECT
       e.financial_year,
       COUNT(e.id) AS expense_count,
       COALESCE(SUM(e.amount_paid), 0.00) AS total_amount
     FROM expenses e
     ${whereClause}
     GROUP BY e.financial_year
     ORDER BY e.financial_year ASC`,
    params
  );

  return {
    approvedTotals: approvedRows[0],
    totals: totalsRows[0],
    byCategory,
    byVendor,
    byFinancialYear,
  };
}
