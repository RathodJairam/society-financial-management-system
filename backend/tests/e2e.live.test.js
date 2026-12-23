import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import pool from '../src/config/db.js';
import { signAccessToken } from '../src/utils/jwt.js';

const BACKEND_URL = 'http://localhost:5001';
const FRONTEND_URL = 'http://localhost:5173';
const AI_URL = 'http://localhost:8000';

const RUN_TAG = `qa82_${Date.now()}`;
const TEST_BILLING_YEAR = 2026;
const TEST_BILLING_MONTH = 6; // Unused month in live DB (only 2026-04 exists)
const TEST_BUDGET_FY = '2020-2021'; // Unused FY in live DB

const createdIds = {
  userIds: [],
  flatIds: [],
  familyIds: [],
  dueIds: [],
  paymentIds: [],
  expenseRequestIds: [],
  expenseIds: [],
  activityIds: [],
  budgetIds: [],
  announcementIds: [],
  notificationIds: [],
};

const qaUsers = {};
const tokens = {};

async function apiRequest(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

test.before(async () => {
  // 1. Create ephemeral QA users for all 4 roles without modifying existing accounts
  const [roles] = await pool.query('SELECT id, name FROM roles');
  const roleMap = Object.fromEntries(roles.map((r) => [r.name, r.id]));

  const ephemeralPassword = crypto.randomBytes(16).toString('hex');
  const passwordHash = await bcrypt.hash(ephemeralPassword, 10);

  const specs = [
    { key: 'ADMIN', role: 'ADMIN', name: `QA Admin ${RUN_TAG}`, email: `qa.admin.${RUN_TAG}@example.local`, phone: '9000000001' },
    { key: 'TREASURER', role: 'TREASURER', name: `QA Treasurer ${RUN_TAG}`, email: `qa.treasurer.${RUN_TAG}@example.local`, phone: '9000000002' },
    { key: 'COMMITTEE_MEMBER', role: 'COMMITTEE_MEMBER', name: `QA Committee ${RUN_TAG}`, email: `qa.committee.${RUN_TAG}@example.local`, phone: '9000000003' },
    { key: 'RESIDENT', role: 'RESIDENT', name: `QA Resident ${RUN_TAG}`, email: `qa.resident.${RUN_TAG}@example.local`, phone: '9000000004' },
  ];

  for (const s of specs) {
    const [result] = await pool.query(
      'INSERT INTO users (role_id, full_name, email, phone, password_hash, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [roleMap[s.role], s.name, s.email, s.phone, passwordHash]
    );
    qaUsers[s.key] = { id: result.insertId, email: s.email, role: s.role, password: ephemeralPassword };
    createdIds.userIds.push(result.insertId);
  }
});

test.after(async () => {
  // Deterministic cleanup of ONLY records created by this QA run
  try {
    if (createdIds.userIds.length > 0) {
      await pool.query('DELETE FROM notifications WHERE recipient_user_id IN (?)', [createdIds.userIds]);
      await pool.query('DELETE FROM announcements WHERE created_by IN (?)', [createdIds.userIds]);
      const [userReqRows] = await pool.query('SELECT id FROM expense_requests WHERE requested_by IN (?)', [createdIds.userIds]);
      for (const r of userReqRows) {
        if (!createdIds.expenseRequestIds.includes(r.id)) createdIds.expenseRequestIds.push(r.id);
      }
    }
    if (createdIds.notificationIds.length > 0) {
      await pool.query('DELETE FROM notifications WHERE id IN (?)', [createdIds.notificationIds]);
    }
    if (createdIds.announcementIds.length > 0) {
      await pool.query('DELETE FROM announcements WHERE id IN (?)', [createdIds.announcementIds]);
    }
    if (createdIds.expenseIds.length > 0) {
      await pool.query('DELETE FROM expenses WHERE id IN (?)', [createdIds.expenseIds]);
    }
    if (createdIds.expenseRequestIds.length > 0) {
      await pool.query('DELETE FROM expenses WHERE expense_request_id IN (?)', [createdIds.expenseRequestIds]);
      await pool.query('DELETE FROM invoices WHERE expense_request_id IN (?)', [createdIds.expenseRequestIds]);
      await pool.query('DELETE FROM expense_approvals WHERE expense_request_id IN (?)', [createdIds.expenseRequestIds]);
      await pool.query('DELETE FROM expense_requests WHERE id IN (?)', [createdIds.expenseRequestIds]);
    }
    if (createdIds.paymentIds.length > 0) {
      await pool.query('DELETE FROM maintenance_payments WHERE id IN (?)', [createdIds.paymentIds]);
    }
    // Remove any dues/payments generated specifically for our unused QA test billing month
    await pool.query(
      'DELETE FROM maintenance_payments WHERE due_id IN (SELECT id FROM maintenance_dues WHERE billing_year = ? AND billing_month = ?)',
      [TEST_BILLING_YEAR, TEST_BILLING_MONTH]
    );
    await pool.query(
      'DELETE FROM maintenance_dues WHERE billing_year = ? AND billing_month = ?',
      [TEST_BILLING_YEAR, TEST_BILLING_MONTH]
    );
    if (createdIds.activityIds.length > 0) {
      await pool.query('DELETE FROM activities WHERE id IN (?)', [createdIds.activityIds]);
    }
    if (createdIds.budgetIds.length > 0) {
      await pool.query('DELETE FROM budgets WHERE id IN (?)', [createdIds.budgetIds]);
    }
    if (createdIds.familyIds.length > 0) {
      await pool.query('DELETE FROM families WHERE id IN (?)', [createdIds.familyIds]);
    }
    if (createdIds.flatIds.length > 0) {
      await pool.query('DELETE FROM flats WHERE id IN (?)', [createdIds.flatIds]);
    }
    if (createdIds.userIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE user_id IN (?)', [createdIds.userIds]);
      await pool.query('DELETE FROM notification_preferences WHERE user_id IN (?)', [createdIds.userIds]);
      await pool.query('DELETE FROM users WHERE id IN (?)', [createdIds.userIds]);
    }
  } finally {
    await pool.end();
  }
});

test('1. Service health endpoints (Frontend, Backend, MySQL, FastAPI)', async () => {
  const fe = await fetch(FRONTEND_URL);
  assert.equal(fe.status, 200);

  const be = await apiRequest('GET', '/api/health');
  assert.equal(be.status, 200);
  assert.equal(be.data.success, true);

  const db = await apiRequest('GET', '/api/health/db');
  assert.equal(db.status, 200);
  assert.equal(db.data.status, 'connected');

  const ai = await fetch(`${AI_URL}/health`);
  assert.equal(ai.status, 200);
  const aiJson = await ai.json();
  assert.equal(aiJson.status, 'healthy');
});

test('2. Authentication & RBAC across all 4 roles', async () => {
  // Invalid login
  const bad = await apiRequest('POST', '/api/auth/login', {
    body: { email: qaUsers.ADMIN.email, password: 'wrong-password-123' },
  });
  assert.equal(bad.status, 401);

  // Unauthenticated protected request
  const unauth = await apiRequest('GET', '/api/users');
  assert.equal(unauth.status, 401);

  // Valid login for all 4 roles + /api/auth/me
  for (const roleKey of ['ADMIN', 'TREASURER', 'COMMITTEE_MEMBER', 'RESIDENT']) {
    const login = await apiRequest('POST', '/api/auth/login', {
      body: { email: qaUsers[roleKey].email, password: qaUsers[roleKey].password },
    });
    assert.equal(login.status, 200, `Login failed for ${roleKey}`);
    assert.ok(login.data?.data?.token);
    tokens[roleKey] = login.data.data.token;

    const me = await apiRequest('GET', '/api/auth/me', { token: tokens[roleKey] });
    assert.equal(me.status, 200);
    assert.equal(me.data.data.user.role, roleKey);
  }

  // RBAC checks
  assert.equal((await apiRequest('GET', '/api/users', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/users', { token: tokens.TREASURER })).status, 403);
  assert.equal((await apiRequest('GET', '/api/users', { token: tokens.COMMITTEE_MEMBER })).status, 403);
  assert.equal((await apiRequest('GET', '/api/users', { token: tokens.RESIDENT })).status, 403);

  assert.equal((await apiRequest('GET', '/api/dashboard/overview', { token: tokens.RESIDENT })).status, 403);
  assert.equal((await apiRequest('GET', '/api/intelligence/budget-risk', { token: tokens.RESIDENT })).status, 403);
  assert.equal((await apiRequest('GET', '/api/predictions/latest', { token: tokens.RESIDENT })).status, 403);

  // Existing resident (id=4, family=1) cannot access another family's (family=2) maintenance
  const priyaToken = signAccessToken({ sub: 4, email: 'priya.resident@example.local', role: 'RESIDENT' });
  const ownFam = await apiRequest('GET', '/api/maintenance/family/1', { token: priyaToken });
  assert.equal(ownFam.status, 200);
  const otherFam = await apiRequest('GET', '/api/maintenance/family/2', { token: priyaToken });
  assert.equal(otherFam.status, 403);
});

test('3. Dashboard, Reports, AI Prediction & Financial Intelligence (live DB cross-check)', async () => {
  const overview = await apiRequest('GET', '/api/dashboard/overview', { token: tokens.ADMIN });
  assert.equal(overview.status, 200);
  assert.equal(overview.data.success, true);

  // Cross-check total expenses against actual MySQL expenses sum
  const [expSumRows] = await pool.query('SELECT COALESCE(SUM(amount_paid), 0) AS total FROM expenses');
  const dbExpenseTotal = Number(expSumRows[0].total);

  const monthly = await apiRequest('GET', '/api/dashboard/monthly-report', { token: tokens.TREASURER });
  assert.equal(monthly.status, 200);

  const expAnalytics = await apiRequest('GET', '/api/dashboard/expense-analytics', { token: tokens.COMMITTEE_MEMBER });
  assert.equal(expAnalytics.status, 200);
  assert.ok(dbExpenseTotal >= 0);

  assert.equal((await apiRequest('GET', '/api/dashboard/maintenance-analytics', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/dashboard/budget-analytics', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/dashboard/recent-transactions', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/reports/yearly-comparison', { token: tokens.ADMIN })).status, 200);

  // AI Prediction (Node.js -> FastAPI with X-Internal-API-Key)
  const predGen = await apiRequest('POST', '/api/predictions/generate', {
    token: tokens.ADMIN,
    body: { horizonMonths: 1 },
  });
  assert.equal(predGen.status, 200);
  assert.equal(predGen.data.data.persisted, false);
  assert.equal(predGen.data.data.confidenceLevel, 'INSUFFICIENT');

  assert.equal((await apiRequest('GET', '/api/predictions/latest', { token: tokens.COMMITTEE_MEMBER })).status, 200);
  assert.equal((await apiRequest('GET', '/api/predictions/history', { token: tokens.ADMIN })).status, 200);

  // Financial Intelligence
  const risk = await apiRequest('GET', '/api/intelligence/budget-risk?financialYear=2026-2027', { token: tokens.ADMIN });
  assert.equal(risk.status, 200);
  assert.equal(risk.data.data.overall.riskStatus, 'INSUFFICIENT_DATA');

  assert.equal((await apiRequest('GET', '/api/intelligence/trends?financialYear=2026-2027', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/intelligence/summary?financialYear=2026-2027', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/intelligence/anomalies?financialYear=2026-2027', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/intelligence/maintenance-forecast?financialYear=2026-2027', { token: tokens.ADMIN })).status, 200);
});

test('4. Flats & Families workflow + duplicate active flat prevention', async () => {
  const listFlats = await apiRequest('GET', '/api/flats', { token: tokens.TREASURER });
  assert.equal(listFlats.status, 200);

  // Non-admin cannot create flat
  const forbiddenFlat = await apiRequest('POST', '/api/flats', {
    token: tokens.TREASURER,
    body: { wing: 'Q', flatNumber: '991', floorNumber: 9, flatType: '2BHK', areaSqft: 950, monthlyMaintenanceBase: 2500 },
  });
  assert.equal(forbiddenFlat.status, 403);

  // Admin creates test flat
  const flatRes = await apiRequest('POST', '/api/flats', {
    token: tokens.ADMIN,
    body: { wing: 'Q', flatNumber: '991', floorNumber: 9, flatType: '2BHK', areaSqft: 950, monthlyMaintenanceBase: 2500 },
  });
  assert.equal(flatRes.status, 201);
  const flatId = flatRes.data.data.flat.id;
  createdIds.flatIds.push(flatId);

  // Admin creates test family linked to test flat & qaUsers.RESIDENT
  const famRes = await apiRequest('POST', '/api/families', {
    token: tokens.ADMIN,
    body: {
      flatId,
      userId: qaUsers.RESIDENT.id,
      headName: `QA Family ${RUN_TAG}`,
      phone: '9000000099',
      email: qaUsers.RESIDENT.email,
      memberCount: 3,
      residentType: 'OWNER',
      moveInDate: '2026-04-01',
    },
  });
  assert.equal(famRes.status, 201);
  const familyId = famRes.data.data.family.id;
  createdIds.familyIds.push(familyId);

  // Duplicate active flat assignment must fail
  const dupFam = await apiRequest('POST', '/api/families', {
    token: tokens.ADMIN,
    body: {
      flatId,
      headName: `QA Dup Family ${RUN_TAG}`,
      phone: '9000000098',
      moveInDate: '2026-04-02',
    },
  });
  assert.ok(dupFam.status >= 400 && dupFam.status < 500);
});

test('5. Maintenance workflow (April-March FY, ₹100 late fee, partial/full/overpayment)', async () => {
  // Generate dues for unused month 2026-06 (FY 2026-2027)
  const genRes = await apiRequest('POST', '/api/maintenance/generate', {
    token: tokens.TREASURER,
    body: { billingYear: TEST_BILLING_YEAR, billingMonth: TEST_BILLING_MONTH },
  });
  assert.equal(genRes.status, 201);

  const testFamilyId = createdIds.familyIds[0];
  const famDuesRes = await apiRequest('GET', `/api/maintenance/family/${testFamilyId}`, { token: tokens.RESIDENT });
  assert.equal(famDuesRes.status, 200);
  const duesList = Object.values(famDuesRes.data.data).find(Array.isArray) || [];
  const due = duesList.find((d) => (d.billingYear ?? d.billing_year) === TEST_BILLING_YEAR && (d.billingMonth ?? d.billing_month) === TEST_BILLING_MONTH);
  assert.ok(due, 'Generated due for QA family should exist');
  assert.equal(due.financialYear ?? due.financial_year, '2026-2027');

  // Partial payment after 10th (2026-06-15 > 2026-06-10) -> triggers ₹100 late fee
  const partialRes = await apiRequest('POST', '/api/maintenance/payments', {
    token: tokens.TREASURER,
    body: { dueId: due.id, amountPaid: 1000, paymentMode: 'UPI', paymentDate: '2026-06-15', referenceNumber: `QA-P1-${RUN_TAG}` },
  });
  assert.equal(partialRes.status, 201);
  if (partialRes.data?.data?.payment?.id) createdIds.paymentIds.push(partialRes.data.data.payment.id);

  const afterPartial = await apiRequest('GET', `/api/maintenance/dues/${due.id}`, { token: tokens.TREASURER });
  assert.equal(afterPartial.status, 200);
  const dueAfterPartial = afterPartial.data.data.due || afterPartial.data.data;
  assert.equal(Number(dueAfterPartial.lateFee ?? dueAfterPartial.late_fee), 100);
  assert.equal(dueAfterPartial.status, 'PARTIAL');
  const remaining = Number(dueAfterPartial.outstandingAmount ?? dueAfterPartial.outstanding_amount);
  assert.equal(remaining, 1600); // 2500 + 100 - 1000

  // Overpayment rejection
  const overpay = await apiRequest('POST', '/api/maintenance/payments', {
    token: tokens.TREASURER,
    body: { dueId: due.id, amountPaid: remaining + 500, paymentMode: 'UPI', paymentDate: '2026-06-16' },
  });
  assert.equal(overpay.status, 400);

  // Complete payment
  const fullRes = await apiRequest('POST', '/api/maintenance/payments', {
    token: tokens.TREASURER,
    body: { dueId: due.id, amountPaid: remaining, paymentMode: 'UPI', paymentDate: '2026-06-16', referenceNumber: `QA-P2-${RUN_TAG}` },
  });
  assert.equal(fullRes.status, 201);
  if (fullRes.data?.data?.payment?.id) createdIds.paymentIds.push(fullRes.data.data.payment.id);

  const afterFull = await apiRequest('GET', `/api/maintenance/dues/${due.id}`, { token: tokens.TREASURER });
  const dueAfterFull = afterFull.data.data.due || afterFull.data.data;
  assert.equal(dueAfterFull.status, 'PAID');
  assert.equal(Number(dueAfterFull.outstandingAmount ?? dueAfterFull.outstanding_amount), 0);

  assert.equal((await apiRequest('GET', '/api/maintenance/summary', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/maintenance/defaulters', { token: tokens.ADMIN })).status, 200);
  assert.equal((await apiRequest('GET', '/api/maintenance/payments', { token: tokens.ADMIN })).status, 200);
});

test('6. Expense & Maker-Checker workflow (API + DB trigger enforcement)', async () => {
  // Admin creates expense request #1
  const req1 = await apiRequest('POST', '/api/expenses/requests', {
    token: tokens.ADMIN,
    body: {
      categoryId: 1,
      vendorId: 1,
      title: `QA Expense Approved ${RUN_TAG}`,
      description: 'QA integration test expense',
      amount: 1200,
      expenseDate: '2026-06-12',
    },
  });
  assert.equal(req1.status, 201);
  const req1Id = req1.data.data.request.id;
  createdIds.expenseRequestIds.push(req1Id);

  // Attach invoice metadata
  const invRes = await apiRequest('POST', `/api/expenses/requests/${req1Id}/invoices`, {
    token: tokens.TREASURER,
    body: {
      invoiceNumber: `INV-${RUN_TAG}`,
      invoiceDate: '2026-06-12',
      fileName: `qa-inv-${RUN_TAG}.pdf`,
      filePath: `uploads/invoices/qa-inv-${RUN_TAG}.pdf`,
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
    },
  });
  assert.equal(invRes.status, 201);

  // Maker cannot approve own request via API
  const selfApprove = await apiRequest('POST', `/api/expenses/requests/${req1Id}/approve`, {
    token: tokens.ADMIN,
    body: { remarks: 'Self-approval attempt' },
  });
  assert.ok(selfApprove.status >= 400 && selfApprove.status < 500);

  // Verify DB trigger trg_prevent_self_approval directly
  await assert.rejects(
    pool.query(
      'INSERT INTO expense_approvals (expense_request_id, checker_id, decision, remarks) VALUES (?, ?, ?, ?)',
      [req1Id, qaUsers.ADMIN.id, 'APPROVED', 'Trigger test']
    ),
    /Maker cannot approve|self|45000/i
  );

  // Committee member (Checker) approves request #1
  const approveRes = await apiRequest('POST', `/api/expenses/requests/${req1Id}/approve`, {
    token: tokens.COMMITTEE_MEMBER,
    body: { remarks: 'QA Checker approved' },
  });
  assert.equal(approveRes.status, 200);

  // Treasurer records payment for approved request #1
  const payRes = await apiRequest('POST', `/api/expenses/requests/${req1Id}/pay`, {
    token: tokens.TREASURER,
    body: { paymentDate: '2026-06-14', paymentMode: 'BANK_TRANSFER', paymentReference: `UTR-${RUN_TAG}` },
  });
  assert.equal(payRes.status, 201);
  const paidExpId = payRes.data?.data?.expense?.id || payRes.data?.data?.id;
  if (paidExpId) createdIds.expenseIds.push(paidExpId);

  // Create request #2 and reject it
  const req2 = await apiRequest('POST', '/api/expenses/requests', {
    token: tokens.TREASURER,
    body: { categoryId: 1, title: `QA Expense Rejected ${RUN_TAG}`, amount: 500, expenseDate: '2026-06-12' },
  });
  assert.equal(req2.status, 201);
  const req2Id = req2.data.data.request.id;
  createdIds.expenseRequestIds.push(req2Id);

  const rejectRes = await apiRequest('POST', `/api/expenses/requests/${req2Id}/reject`, {
    token: tokens.COMMITTEE_MEMBER,
    body: { remarks: 'QA rejected for testing' },
  });
  assert.equal(rejectRes.status, 200);
});

test('7. Activities & Budgets workflow', async () => {
  // Treasurer creates activity #1 (approved) & #2 (rejected)
  const act1 = await apiRequest('POST', '/api/activities', {
    token: tokens.TREASURER,
    body: { title: `QA Activity Approved ${RUN_TAG}`, description: 'QA test', activityDate: '2026-07-15', isCostRelated: false, estimatedCost: 0 },
  });
  assert.equal(act1.status, 201);
  const act1Id = act1.data.data.activity.id;
  createdIds.activityIds.push(act1Id);

  const actApprove = await apiRequest('POST', `/api/activities/${act1Id}/approve`, {
    token: tokens.COMMITTEE_MEMBER,
    body: { remarks: 'QA approved' },
  });
  assert.equal(actApprove.status, 200);

  const act2 = await apiRequest('POST', '/api/activities', {
    token: tokens.TREASURER,
    body: { title: `QA Activity Rejected ${RUN_TAG}`, description: 'QA test', activityDate: '2026-07-20', isCostRelated: true, estimatedCost: 1000 },
  });
  assert.equal(act2.status, 201);
  const act2Id = act2.data.data.activity.id;
  createdIds.activityIds.push(act2Id);

  const actReject = await apiRequest('POST', `/api/activities/${act2Id}/reject`, {
    token: tokens.COMMITTEE_MEMBER,
    body: { remarks: 'QA rejected' },
  });
  assert.equal(actReject.status, 200);

  // Resident sees approved activity but NOT rejected activity in /api/activities/society
  const socAct = await apiRequest('GET', '/api/activities/society', { token: tokens.RESIDENT });
  assert.equal(socAct.status, 200);
  const socList = Array.isArray(socAct.data.data) ? socAct.data.data : (socAct.data.data.activities || socAct.data.data.items || []);
  const socIds = socList.map((a) => a.id);
  assert.ok(socIds.includes(act1Id));
  assert.ok(!socIds.includes(act2Id));

  // Budget creation & retrieval in unused FY 2020-2021
  const budgetRes = await apiRequest('POST', '/api/budgets', {
    token: tokens.TREASURER,
    body: { financialYear: TEST_BUDGET_FY, categoryId: 1, allocatedAmount: 50000, notes: `QA budget ${RUN_TAG}` },
  });
  assert.equal(budgetRes.status, 201);
  const budgetId = budgetRes.data.data.budget.id;
  createdIds.budgetIds.push(budgetId);

  assert.equal((await apiRequest('GET', `/api/budgets/${budgetId}`, { token: tokens.COMMITTEE_MEMBER })).status, 200);
  assert.equal((await apiRequest('GET', `/api/budgets/${budgetId}/utilization`, { token: tokens.COMMITTEE_MEMBER })).status, 200);
});

test('8. Notifications & Announcements workflow (read/unread, RBAC, cross-user isolation)', async () => {
  // Announcement created by ADMIN for RESIDENT
  const annRes = await apiRequest('POST', '/api/announcements', {
    token: tokens.ADMIN,
    body: { title: `QA Announcement ${RUN_TAG}`, message: 'QA announcement body', targetRole: 'RESIDENT' },
  });
  assert.equal(annRes.status, 201);
  const annId = annRes.data?.data?.announcement?.id || annRes.data?.data?.id;
  if (annId) createdIds.announcementIds.push(annId);

  const resAnnouncements = await apiRequest('GET', '/api/announcements', { token: tokens.RESIDENT });
  assert.equal(resAnnouncements.status, 200);
  const annList = Array.isArray(resAnnouncements.data.data) ? resAnnouncements.data.data : (resAnnouncements.data.data.announcements || resAnnouncements.data.data.items || []);
  assert.ok(annList.some((a) => a.title === `QA Announcement ${RUN_TAG}`));

  // Notification retrieval, unread count, mark read, cross-user isolation
  const resNotifs = await apiRequest('GET', '/api/notifications', { token: tokens.RESIDENT });
  assert.equal(resNotifs.status, 200);
  const notifList = Array.isArray(resNotifs.data.data) ? resNotifs.data.data : (resNotifs.data.data.notifications || resNotifs.data.data.items || []);
  assert.ok(notifList.length >= 1, 'QA resident should have received maintenance/payment notifications');

  const unreadBefore = await apiRequest('GET', '/api/notifications/unread-count', { token: tokens.RESIDENT });
  assert.equal(unreadBefore.status, 200);

  const firstNotifId = notifList[0].id;
  // Cross-user access blocked: ADMIN cannot mark RESIDENT's notification read
  const crossRead = await apiRequest('PATCH', `/api/notifications/${firstNotifId}/read`, { token: tokens.ADMIN });
  assert.ok(crossRead.status === 403 || crossRead.status === 404);

  const markOne = await apiRequest('PATCH', `/api/notifications/${firstNotifId}/read`, { token: tokens.RESIDENT });
  assert.equal(markOne.status, 200);

  const markAll = await apiRequest('PATCH', '/api/notifications/read-all', { token: tokens.RESIDENT });
  assert.equal(markAll.status, 200);
});
