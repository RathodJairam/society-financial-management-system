import {
  approveExpenseRequest,
  attachInvoice,
  createCategory,
  createExpenseRequest,
  createVendor,
  getCategories,
  getExpenseById,
  getExpenseRequestDetails,
  getExpenseRequests,
  getExpenseSummary,
  getExpenses,
  getRequestInvoices,
  getVendors,
  recordExpensePayment,
  rejectExpenseRequest,
  updateExpenseRequest,
} from '../services/expense.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await getCategories();
  res.status(200).json({ success: true, data: { categories } });
});

export const addCategory = asyncHandler(async (req, res) => {
  const category = await createCategory(req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Expense category created', data: { category } });
});

export const listVendors = asyncHandler(async (req, res) => {
  const vendors = await getVendors(req.query);
  res.status(200).json({ success: true, data: { vendors } });
});

export const addVendor = asyncHandler(async (req, res) => {
  const vendor = await createVendor(req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Vendor created', data: { vendor } });
});

export const addRequest = asyncHandler(async (req, res) => {
  const request = await createExpenseRequest(req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Expense request created', data: { request } });
});

export const listRequests = asyncHandler(async (req, res) => {
  const result = await getExpenseRequests(req.query);
  res.status(200).json({ success: true, data: result });
});

export const getRequestById = asyncHandler(async (req, res) => {
  const result = await getExpenseRequestDetails(req.params.id);
  res.status(200).json({ success: true, data: result });
});

export const editRequest = asyncHandler(async (req, res) => {
  const request = await updateExpenseRequest(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Expense request updated', data: { request } });
});

export const addInvoice = asyncHandler(async (req, res) => {
  const invoice = await attachInvoice(req.params.id, req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Invoice metadata attached', data: { invoice } });
});

export const listInvoices = asyncHandler(async (req, res) => {
  const invoices = await getRequestInvoices(req.params.id);
  res.status(200).json({ success: true, data: { invoices } });
});

export const approveRequest = asyncHandler(async (req, res) => {
  const result = await approveExpenseRequest(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Expense request approved', data: result });
});

export const rejectRequest = asyncHandler(async (req, res) => {
  const result = await rejectExpenseRequest(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Expense request rejected', data: result });
});

export const payRequest = asyncHandler(async (req, res) => {
  const expense = await recordExpensePayment(req.params.id, req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Expense payment recorded', data: { expense } });
});

export const listPaidExpenses = asyncHandler(async (req, res) => {
  const result = await getExpenses(req.query);
  res.status(200).json({ success: true, data: result });
});

export const getPaidExpenseById = asyncHandler(async (req, res) => {
  const expense = await getExpenseById(req.params.id);
  res.status(200).json({ success: true, data: { expense } });
});

export const summary = asyncHandler(async (req, res) => {
  const result = await getExpenseSummary(req.query);
  res.status(200).json({ success: true, data: result });
});
