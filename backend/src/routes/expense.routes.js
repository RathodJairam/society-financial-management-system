import { Router } from 'express';
import {
  addCategory,
  addInvoice,
  addRequest,
  addVendor,
  approveRequest,
  editRequest,
  getPaidExpenseById,
  getRequestById,
  listCategories,
  listInvoices,
  listPaidExpenses,
  listRequests,
  listVendors,
  payRequest,
  rejectRequest,
  summary,
} from '../controllers/expense.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/rbac.middleware.js';
import { ROLES } from '../utils/roles.js';
import {
  validateApprovalDecision,
  validateAttachInvoice,
  validateCreateCategory,
  validateCreateExpenseRequest,
  validateCreateVendor,
  validateDateRangeQuery,
  validateExpenseIdParam,
  validateRecordExpensePayment,
  validateRejectDecision,
  validateUpdateExpenseRequest,
} from '../validators/expense.validator.js';

const router = Router();

const canCreateOrPay = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER);
const canApproveOrReject = authorizeRoles(ROLES.ADMIN, ROLES.COMMITTEE_MEMBER);
const canView = authorizeRoles(ROLES.ADMIN, ROLES.TREASURER, ROLES.COMMITTEE_MEMBER);

router.use(authenticate);

// Categories & Vendors
router.get('/categories', canView, listCategories);
router.post('/categories', canCreateOrPay, validateCreateCategory, addCategory);
router.get('/vendors', canView, listVendors);
router.post('/vendors', canCreateOrPay, validateCreateVendor, addVendor);

// Expense Requests & Invoices
router.post('/requests', canCreateOrPay, validateCreateExpenseRequest, addRequest);
router.get('/requests', canView, listRequests);
router.get('/requests/:id', canView, validateExpenseIdParam, getRequestById);
router.put('/requests/:id', canCreateOrPay, validateExpenseIdParam, validateUpdateExpenseRequest, editRequest);

router.post('/requests/:id/invoices', canCreateOrPay, validateExpenseIdParam, validateAttachInvoice, addInvoice);
router.get('/requests/:id/invoices', canView, validateExpenseIdParam, listInvoices);

// Maker-Checker Approval & Payment Recording
router.post('/requests/:id/approve', canApproveOrReject, validateExpenseIdParam, validateApprovalDecision, approveRequest);
router.post('/requests/:id/reject', canApproveOrReject, validateExpenseIdParam, validateRejectDecision, rejectRequest);
router.post('/requests/:id/pay', canCreateOrPay, validateExpenseIdParam, validateRecordExpensePayment, payRequest);

// Expense Records & Reports (summary must be before /:id)
router.get('/summary', canView, validateDateRangeQuery, summary);
router.get('/', canView, validateDateRangeQuery, listPaidExpenses);
router.get('/:id', canView, validateExpenseIdParam, getPaidExpenseById);

export default router;
