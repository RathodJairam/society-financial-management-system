import pool from '../config/db.js';

const DUE_SELECT = `
  md.id,
  md.family_id,
  fam.head_name,
  fam.phone AS family_phone,
  fam.user_id AS family_user_id,
  md.flat_id,
  fl.wing,
  fl.flat_number,
  md.billing_year,
  md.billing_month,
  md.financial_year,
  md.base_amount,
  md.late_fee,
  md.paid_amount,
  md.total_due,
  md.outstanding_amount,
  md.due_date,
  md.status,
  md.created_at,
  md.updated_at
`;

/**
 * Finds all active families with their flat's monthly_maintenance_base.
 */
export async function findActiveFamiliesForBilling(connection = pool) {
  const [rows] = await connection.query(
    `SELECT
       fam.id AS family_id,
       fam.flat_id,
       fl.monthly_maintenance_base
     FROM families fam
     INNER JOIN flats fl ON fam.flat_id = fl.id
     WHERE fam.is_active = TRUE
     ORDER BY fam.id ASC`
  );
  return rows;
}

/**
 * Finds family IDs that already have maintenance_dues for a given year/month.
 */
export async function findBilledFamilyIdsForPeriod(billingYear, billingMonth, connection = pool) {
  const [rows] = await connection.query(
    `SELECT family_id
     FROM maintenance_dues
     WHERE billing_year = ? AND billing_month = ?`,
    [billingYear, billingMonth]
  );
  return new Set(rows.map((r) => r.family_id));
}

/**
 * Inserts a new maintenance_dues row and returns its ID.
 */
export async function createMaintenanceDueRecord(
  { familyId, flatId, billingYear, billingMonth, financialYear, baseAmount, dueDate },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO maintenance_dues
       (family_id, flat_id, billing_year, billing_month, financial_year, base_amount, late_fee, paid_amount, due_date, status)
     VALUES (?, ?, ?, ?, ?, ?, 0.00, 0.00, ?, 'PENDING')`,
    [familyId, flatId, billingYear, billingMonth, financialYear, baseAmount, dueDate]
  );
  return result.insertId;
}

/**
 * Finds a single due by ID. Pass forUpdate=true inside a transaction to lock the row.
 */
export async function findDueById(id, connection = pool, forUpdate = false) {
  const lockClause = forUpdate ? 'FOR UPDATE' : '';
  const [rows] = await connection.query(
    `SELECT ${DUE_SELECT}
     FROM maintenance_dues md
     INNER JOIN families fam ON md.family_id = fam.id
     INNER JOIN flats fl ON md.flat_id = fl.id
     WHERE md.id = ?
     LIMIT 1
     ${lockClause}`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Lists dues with pagination and optional filters.
 */
export async function listDues({ page, limit, billingYear, billingMonth, financialYear, status, familyId }) {
  const conditions = [];
  const params = [];

  if (billingYear) {
    conditions.push('md.billing_year = ?');
    params.push(billingYear);
  }
  if (billingMonth) {
    conditions.push('md.billing_month = ?');
    params.push(billingMonth);
  }
  if (financialYear) {
    conditions.push('md.financial_year = ?');
    params.push(financialYear);
  }
  if (status) {
    conditions.push('md.status = ?');
    params.push(status);
  }
  if (familyId) {
    conditions.push('md.family_id = ?');
    params.push(familyId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM maintenance_dues md
     ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${DUE_SELECT}
     FROM maintenance_dues md
     INNER JOIN families fam ON md.family_id = fam.id
     INNER JOIN flats fl ON md.flat_id = fl.id
     ${whereClause}
     ORDER BY md.billing_year DESC, md.billing_month DESC, md.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

/**
 * Finds all payments for a specific due_id.
 */
export async function findPaymentsByDueId(dueId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT
       mp.id,
       mp.due_id,
       mp.family_id,
       mp.amount_paid,
       mp.payment_date,
       mp.payment_mode,
       mp.reference_number,
       mp.is_late_payment,
       mp.late_fee_included,
       mp.recorded_by,
       u.full_name AS recorded_by_name,
       mp.remarks,
       mp.created_at
     FROM maintenance_payments mp
     INNER JOIN users u ON mp.recorded_by = u.id
     WHERE mp.due_id = ?
     ORDER BY mp.payment_date ASC, mp.id ASC`,
    [dueId]
  );
  return rows;
}

/**
 * Checks if a reference_number already exists for the given due_id.
 */
export async function findDuplicatePaymentReference(dueId, referenceNumber, connection = pool) {
  const [rows] = await connection.query(
    `SELECT id FROM maintenance_payments
     WHERE due_id = ? AND reference_number = ?
     LIMIT 1`,
    [dueId, referenceNumber]
  );
  return rows.length > 0;
}

/**
 * Inserts a maintenance_payments record and returns its ID.
 */
export async function createPaymentRecord(
  { dueId, familyId, amountPaid, paymentDate, paymentMode, referenceNumber, isLatePayment, lateFeeIncluded, recordedBy, remarks },
  connection = pool
) {
  const [result] = await connection.query(
    `INSERT INTO maintenance_payments
       (due_id, family_id, amount_paid, payment_date, payment_mode, reference_number, is_late_payment, late_fee_included, recorded_by, remarks)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dueId,
      familyId,
      amountPaid,
      paymentDate,
      paymentMode,
      referenceNumber || null,
      isLatePayment ? 1 : 0,
      lateFeeIncluded,
      recordedBy,
      remarks || null,
    ]
  );
  return result.insertId;
}

/**
 * Updates maintenance_dues late_fee, paid_amount, and status.
 */
export async function updateDuePaymentTotals(dueId, { lateFee, paidAmount, status }, connection = pool) {
  await connection.query(
    `UPDATE maintenance_dues
     SET late_fee = ?, paid_amount = ?, status = ?
     WHERE id = ?`,
    [lateFee, paidAmount, status, dueId]
  );
}

/**
 * Computes aggregate maintenance totals for a specific family.
 */
export async function getFamilyMaintenanceTotals(familyId, financialYear = null) {
  const sql = financialYear
    ? `SELECT
         COALESCE(SUM(total_due), 0.00) AS total_due,
         COALESCE(SUM(paid_amount), 0.00) AS total_paid,
         COALESCE(SUM(outstanding_amount), 0.00) AS total_outstanding,
         COALESCE(SUM(late_fee), 0.00) AS total_late_fees
       FROM maintenance_dues
       WHERE family_id = ? AND financial_year = ?`
    : `SELECT
         COALESCE(SUM(total_due), 0.00) AS total_due,
         COALESCE(SUM(paid_amount), 0.00) AS total_paid,
         COALESCE(SUM(outstanding_amount), 0.00) AS total_outstanding,
         COALESCE(SUM(late_fee), 0.00) AS total_late_fees
       FROM maintenance_dues
       WHERE family_id = ?`;
  const params = financialYear ? [familyId, financialYear] : [familyId];
  const [rows] = await pool.query(sql, params);
  return rows[0];
}

/**
 * Lists maintenance payments with pagination and date/family filters.
 */
export async function listPayments({ page, limit, familyId, dueId, startDate, endDate, paymentMode }) {
  const conditions = [];
  const params = [];

  if (familyId) {
    conditions.push('mp.family_id = ?');
    params.push(familyId);
  }
  if (dueId) {
    conditions.push('mp.due_id = ?');
    params.push(dueId);
  }
  if (startDate) {
    conditions.push('DATE(mp.payment_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(mp.payment_date) <= ?');
    params.push(endDate);
  }
  if (paymentMode) {
    conditions.push('mp.payment_mode = ?');
    params.push(paymentMode);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM maintenance_payments mp ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT
       mp.id,
       mp.due_id,
       mp.family_id,
       fam.head_name,
       fl.wing,
       fl.flat_number,
       md.billing_year,
       md.billing_month,
       md.financial_year,
       mp.amount_paid,
       mp.payment_date,
       mp.payment_mode,
       mp.reference_number,
       mp.is_late_payment,
       mp.late_fee_included,
       mp.recorded_by,
       u.full_name AS recorded_by_name,
       mp.remarks,
       mp.created_at
     FROM maintenance_payments mp
     INNER JOIN maintenance_dues md ON mp.due_id = md.id
     INNER JOIN families fam ON mp.family_id = fam.id
     INNER JOIN flats fl ON md.flat_id = fl.id
     INNER JOIN users u ON mp.recorded_by = u.id
     ${whereClause}
     ORDER BY mp.payment_date DESC, mp.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}

/**
 * Computes aggregate maintenance summary (total billed, collected, outstanding, late fees).
 */
export async function getMaintenanceSummaryStats({ financialYear, billingYear, billingMonth }) {
  const conditions = [];
  const params = [];

  if (financialYear) {
    conditions.push('financial_year = ?');
    params.push(financialYear);
  }
  if (billingYear) {
    conditions.push('billing_year = ?');
    params.push(billingYear);
  }
  if (billingMonth) {
    conditions.push('billing_month = ?');
    params.push(billingMonth);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT
       COUNT(*) AS dues_count,
       COALESCE(SUM(base_amount), 0.00) AS total_base_billed,
       COALESCE(SUM(late_fee), 0.00) AS total_late_fees,
       COALESCE(SUM(total_due), 0.00) AS total_billed,
       COALESCE(SUM(paid_amount), 0.00) AS total_collected,
       COALESCE(SUM(outstanding_amount), 0.00) AS total_outstanding,
       SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) AS paid_count,
       SUM(CASE WHEN status = 'PARTIAL' THEN 1 ELSE 0 END) AS partial_count,
       SUM(CASE WHEN status IN ('PENDING', 'OVERDUE') THEN 1 ELSE 0 END) AS unpaid_count
     FROM maintenance_dues
     ${whereClause}`,
    params
  );

  return rows[0];
}

/**
 * Lists families with outstanding maintenance dues (defaulters).
 */
export async function listDefaulters({ page, limit, financialYear }) {
  const conditions = ['md.outstanding_amount > 0'];
  const params = [];

  if (financialYear) {
    conditions.push('md.financial_year = ?');
    params.push(financialYear);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const offset = (page - 1) * limit;

  const [countRows] = await pool.query(
    `SELECT COUNT(DISTINCT md.family_id) AS total
     FROM maintenance_dues md
     ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT
       fam.id AS family_id,
       fam.head_name,
       fam.phone,
       fam.email,
       fl.id AS flat_id,
       fl.wing,
       fl.flat_number,
       COUNT(md.id) AS unpaid_dues_count,
       COALESCE(SUM(md.total_due), 0.00) AS total_due,
       COALESCE(SUM(md.paid_amount), 0.00) AS total_paid,
       COALESCE(SUM(md.outstanding_amount), 0.00) AS total_outstanding,
       COALESCE(SUM(md.late_fee), 0.00) AS total_late_fees,
       MIN(md.due_date) AS oldest_due_date
     FROM maintenance_dues md
     INNER JOIN families fam ON md.family_id = fam.id
     INNER JOIN flats fl ON md.flat_id = fl.id
     ${whereClause}
     GROUP BY fam.id, fam.head_name, fam.phone, fam.email, fl.id, fl.wing, fl.flat_number
     ORDER BY total_outstanding DESC, oldest_due_date ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
}
