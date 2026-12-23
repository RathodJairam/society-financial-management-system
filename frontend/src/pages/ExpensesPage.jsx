import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit2,
  Eye,
  FileText,
  FolderPlus,
  Loader2,
  Plus,
  Receipt,
  RefreshCw,
  Store,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../hooks/useAuth';
import { fetchActivities } from '../services/activityService';
import {
  approveExpenseRequest,
  attachInvoiceMetadataRequest,
  createExpenseCategoryRequest,
  createExpenseRequest,
  createExpenseVendorRequest,
  fetchExpenseCategories,
  fetchExpenseRequestById,
  fetchExpenseRequests,
  fetchExpenseSummary,
  fetchExpenseVendors,
  fetchRecordedExpenseById,
  fetchRecordedExpenses,
  payExpenseRequest,
  rejectExpenseRequest,
  updateExpenseRequest,
} from '../services/expenseService';
import {
  formatShortDate,
  getCurrentFinancialYear,
  getFinancialYearOptions,
} from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';
import { ROLES } from '../utils/roles';

const REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED'];
const PAYMENT_MODES = ['BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'CARD'];
const RECURRING_CYCLES = ['NONE', 'MONTHLY', 'QUARTERLY', 'YEARLY'];

const STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-sky-50 text-sky-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  PAID: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
};

const EMPTY_REQUEST_FORM = {
  title: '',
  description: '',
  categoryId: '',
  vendorId: '',
  activityId: '',
  amount: '',
  expenseDate: new Date().toISOString().slice(0, 10),
  isRecurring: false,
};

const EMPTY_VENDOR_FORM = {
  name: '',
  serviceType: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstNumber: '',
  isRecurring: false,
  recurringCycle: 'NONE',
  defaultAmount: '',
};

const EMPTY_INVOICE_FORM = {
  invoiceNumber: '',
  invoiceDate: new Date().toISOString().slice(0, 10),
  fileName: '',
  filePath: '',
  mimeType: 'application/pdf',
  fileSizeBytes: '',
};

export function ExpensesPage() {
  const { user, role } = useAuth();
  const canCreateOrPay = role === ROLES.ADMIN || role === ROLES.TREASURER;
  const canApproveOrReject = role === ROLES.ADMIN || role === ROLES.COMMITTEE_MEMBER;

  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());
  const [activeTab, setActiveTab] = useState('requests');
  const [notice, setNotice] = useState(null);

  // Summary
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  // Categories & Vendors & Eligible Activities
  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [activities, setActivities] = useState([]);
  const [metaLoading, setMetaLoading] = useState(true);

  // Requests
  const [requests, setRequests] = useState([]);
  const [reqPagination, setReqPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [reqPage, setReqPage] = useState(1);
  const [reqStatusFilter, setReqStatusFilter] = useState('');
  const [reqCategoryFilter, setReqCategoryFilter] = useState('');
  const [reqLoading, setReqLoading] = useState(true);
  const [reqError, setReqError] = useState('');

  // Recorded Expenses
  const [expenses, setExpenses] = useState([]);
  const [expPagination, setExpPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [expPage, setExpPage] = useState(1);
  const [expCategoryFilter, setExpCategoryFilter] = useState('');
  const [expStartDate, setExpStartDate] = useState('');
  const [expEndDate, setExpEndDate] = useState('');
  const [expLoading, setExpLoading] = useState(true);
  const [expError, setExpError] = useState('');

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', description: '' });
  const [catError, setCatError] = useState('');
  const [catSaving, setCatSaving] = useState(false);

  // Vendor Modal
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorForm, setVendorForm] = useState(EMPTY_VENDOR_FORM);
  const [vendorError, setVendorError] = useState('');
  const [vendorSaving, setVendorSaving] = useState(false);

  // Request Create/Edit Modal
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [reqForm, setReqForm] = useState(EMPTY_REQUEST_FORM);
  const [reqFormError, setReqFormError] = useState('');
  const [reqSaving, setReqSaving] = useState(false);

  // Request Details Modal
  const [viewRequestDetail, setViewRequestDetail] = useState(null);
  const [viewRequestLoading, setViewRequestLoading] = useState(false);

  // Expense Details Modal
  const [viewExpense, setViewExpense] = useState(null);

  // Invoice Metadata Modal
  const [invoiceTarget, setInvoiceTarget] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState(EMPTY_INVOICE_FORM);
  const [invoiceError, setInvoiceError] = useState('');
  const [invoiceSaving, setInvoiceSaving] = useState(false);

  // Approve Confirm / Reject Modal
  const [approveTarget, setApproveTarget] = useState(null);
  const [approveRemarks, setApproveRemarks] = useState('');
  const [approveSaving, setApproveSaving] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejectSaving, setRejectSaving] = useState(false);

  // Pay Modal
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState(() => ({
    amountPaid: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: 'BANK_TRANSFER',
    paymentReference: '',
    remarks: '',
  }));
  const [payError, setPayError] = useState('');
  const [paySaving, setPaySaving] = useState(false);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const params = {};
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      const res = await fetchExpenseSummary(params);
      setSummary(res?.data || null);
    } catch (err) {
      setSummaryError(err?.message || 'Unable to load expense summary.');
    } finally {
      setSummaryLoading(false);
    }
  }, [selectedFy]);

  const loadCategoriesAndVendors = useCallback(async () => {
    setMetaLoading(true);
    try {
      const [catRes, venRes, actRes] = await Promise.all([
        fetchExpenseCategories(),
        fetchExpenseVendors(),
        fetchActivities({ page: 1, limit: 100, isCostRelated: 'true', approvalStatus: 'APPROVED' }),
      ]);
      setCategories(catRes?.data?.categories || []);
      setVendors(venRes?.data?.vendors || []);
      setActivities(actRes?.data?.activities || []);
    } catch {
      // Handled per tab if needed
    } finally {
      setMetaLoading(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setReqLoading(true);
    setReqError('');
    try {
      const params = { page: reqPage, limit: 10 };
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      if (reqStatusFilter) params.status = reqStatusFilter;
      if (reqCategoryFilter) params.categoryId = Number(reqCategoryFilter);
      const res = await fetchExpenseRequests(params);
      setRequests(res?.data?.requests || []);
      setReqPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setReqError(err?.message || 'Unable to load expense requests.');
    } finally {
      setReqLoading(false);
    }
  }, [reqPage, selectedFy, reqStatusFilter, reqCategoryFilter]);

  const loadExpenses = useCallback(async () => {
    setExpLoading(true);
    setExpError('');
    try {
      const params = { page: expPage, limit: 10 };
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      if (expCategoryFilter) params.categoryId = Number(expCategoryFilter);
      if (expStartDate) params.startDate = expStartDate;
      if (expEndDate) params.endDate = expEndDate;
      const res = await fetchRecordedExpenses(params);
      setExpenses(res?.data?.expenses || []);
      setExpPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setExpError(err?.message || 'Unable to load recorded expenses.');
    } finally {
      setExpLoading(false);
    }
  }, [expPage, selectedFy, expCategoryFilter, expStartDate, expEndDate]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadSummary();
    });
    return () => {
      active = false;
    };
  }, [loadSummary]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadCategoriesAndVendors();
    });
    return () => {
      active = false;
    };
  }, [loadCategoriesAndVendors]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadRequests();
    });
    return () => {
      active = false;
    };
  }, [loadRequests]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadExpenses();
    });
    return () => {
      active = false;
    };
  }, [loadExpenses]);

  function refreshAll() {
    loadSummary();
    loadCategoriesAndVendors();
    loadRequests();
    loadExpenses();
  }

  // Category Handler
  async function handleCategorySubmit(e) {
    e.preventDefault();
    setCatError('');
    if (!catForm.name.trim()) {
      setCatError('Category name is required.');
      return;
    }
    setCatSaving(true);
    try {
      await createExpenseCategoryRequest({
        name: catForm.name.trim(),
        description: catForm.description.trim() || null,
      });
      setCatModalOpen(false);
      setCatForm({ name: '', description: '' });
      setNotice({ type: 'success', message: 'Expense category created.' });
      loadCategoriesAndVendors();
    } catch (err) {
      setCatError(err?.message || 'Failed to create category.');
    } finally {
      setCatSaving(false);
    }
  }

  // Vendor Handler
  async function handleVendorSubmit(e) {
    e.preventDefault();
    setVendorError('');
    if (!vendorForm.name.trim() || !vendorForm.serviceType.trim() || !vendorForm.phone.trim()) {
      setVendorError('Name, service type, and phone are required.');
      return;
    }
    setVendorSaving(true);
    try {
      await createExpenseVendorRequest({
        name: vendorForm.name.trim(),
        serviceType: vendorForm.serviceType.trim(),
        contactPerson: vendorForm.contactPerson.trim() || null,
        phone: vendorForm.phone.trim(),
        email: vendorForm.email.trim() || null,
        gstNumber: vendorForm.gstNumber.trim() || null,
        isRecurring: vendorForm.isRecurring,
        recurringCycle: vendorForm.recurringCycle,
        defaultAmount: vendorForm.defaultAmount ? Number(vendorForm.defaultAmount) : null,
      });
      setVendorModalOpen(false);
      setVendorForm(EMPTY_VENDOR_FORM);
      setNotice({ type: 'success', message: 'Vendor added successfully.' });
      loadCategoriesAndVendors();
    } catch (err) {
      setVendorError(err?.message || 'Failed to create vendor.');
    } finally {
      setVendorSaving(false);
    }
  }

  // Expense Request Handlers
  function openCreateRequest() {
    setEditingRequest(null);
    setReqForm(EMPTY_REQUEST_FORM);
    setReqFormError('');
    setReqModalOpen(true);
  }

  function openEditRequest(request) {
    setEditingRequest(request);
    setReqForm({
      title: request.title || '',
      description: request.description || '',
      categoryId: String(request.categoryId || ''),
      vendorId: request.vendorId ? String(request.vendorId) : '',
      activityId: request.activityId ? String(request.activityId) : '',
      amount: String(request.amount || ''),
      expenseDate: request.expenseDate ? String(request.expenseDate).slice(0, 10) : '',
      isRecurring: Boolean(request.isRecurring),
    });
    setReqFormError('');
    setReqModalOpen(true);
  }

  async function handleRequestSubmit(e) {
    e.preventDefault();
    setReqFormError('');
    if (!reqForm.title.trim() || !reqForm.categoryId || !reqForm.amount || !reqForm.expenseDate) {
      setReqFormError('Title, category, amount, and expense date are required.');
      return;
    }
    if (Number(reqForm.amount) <= 0) {
      setReqFormError('Requested amount must be greater than 0.');
      return;
    }

    const payload = {
      title: reqForm.title.trim(),
      description: reqForm.description.trim() || null,
      categoryId: Number(reqForm.categoryId),
      vendorId: reqForm.vendorId ? Number(reqForm.vendorId) : null,
      activityId: reqForm.activityId ? Number(reqForm.activityId) : null,
      amount: Number(reqForm.amount),
      expenseDate: reqForm.expenseDate,
      isRecurring: reqForm.isRecurring,
    };

    setReqSaving(true);
    try {
      if (editingRequest) {
        await updateExpenseRequest(editingRequest.id, payload);
        setNotice({ type: 'success', message: 'Expense request updated.' });
      } else {
        await createExpenseRequest(payload);
        setNotice({ type: 'success', message: 'Expense request created (status: PENDING).' });
      }
      setReqModalOpen(false);
      refreshAll();
    } catch (err) {
      setReqFormError(err?.message || 'Failed to save expense request.');
    } finally {
      setReqSaving(false);
    }
  }

  async function handleViewRequest(id) {
    setViewRequestLoading(true);
    setViewRequestDetail({ request: null, invoices: [], approval: null });
    try {
      const res = await fetchExpenseRequestById(id);
      setViewRequestDetail(res?.data || null);
    } catch (err) {
      setViewRequestDetail(null);
      setNotice({ type: 'error', message: err?.message || 'Unable to load request details.' });
    } finally {
      setViewRequestLoading(false);
    }
  }

  async function handleViewExpense(id) {
    try {
      const res = await fetchRecordedExpenseById(id);
      setViewExpense(res?.data?.expense || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load expense details.' });
    }
  }

  // Invoice Metadata Handler
  function openInvoiceModal(request) {
    setInvoiceTarget(request);
    setInvoiceForm({
      ...EMPTY_INVOICE_FORM,
      invoiceDate: request.expenseDate ? String(request.expenseDate).slice(0, 10) : EMPTY_INVOICE_FORM.invoiceDate,
    });
    setInvoiceError('');
  }

  async function handleInvoiceSubmit(e) {
    e.preventDefault();
    if (!invoiceTarget) return;
    setInvoiceError('');
    if (
      !invoiceForm.invoiceNumber.trim() ||
      !invoiceForm.invoiceDate ||
      !invoiceForm.fileName.trim() ||
      !invoiceForm.filePath.trim() ||
      !invoiceForm.mimeType.trim() ||
      !Number(invoiceForm.fileSizeBytes)
    ) {
      setInvoiceError('All invoice metadata fields are required.');
      return;
    }

    setInvoiceSaving(true);
    try {
      await attachInvoiceMetadataRequest(invoiceTarget.id, {
        invoiceNumber: invoiceForm.invoiceNumber.trim(),
        invoiceDate: invoiceForm.invoiceDate,
        fileName: invoiceForm.fileName.trim(),
        filePath: invoiceForm.filePath.trim(),
        mimeType: invoiceForm.mimeType.trim(),
        fileSizeBytes: Number(invoiceForm.fileSizeBytes),
      });
      setInvoiceTarget(null);
      setNotice({ type: 'success', message: 'Invoice metadata attached successfully.' });
      if (viewRequestDetail?.request?.id === invoiceTarget.id) {
        handleViewRequest(invoiceTarget.id);
      }
    } catch (err) {
      setInvoiceError(err?.message || 'Failed to attach invoice metadata.');
    } finally {
      setInvoiceSaving(false);
    }
  }

  // Approve / Reject Handlers
  async function handleConfirmApprove() {
    if (!approveTarget) return;
    setApproveSaving(true);
    try {
      await approveExpenseRequest(approveTarget.id, approveRemarks.trim());
      setApproveTarget(null);
      setApproveRemarks('');
      setNotice({ type: 'success', message: 'Expense request approved.' });
      refreshAll();
    } catch (err) {
      setApproveTarget(null);
      setNotice({ type: 'error', message: err?.message || 'Failed to approve expense request.' });
    } finally {
      setApproveSaving(false);
    }
  }

  async function handleRejectSubmit(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    setRejectError('');
    if (!rejectRemarks.trim()) {
      setRejectError('A rejection reason is required.');
      return;
    }
    setRejectSaving(true);
    try {
      await rejectExpenseRequest(rejectTarget.id, rejectRemarks.trim());
      setRejectTarget(null);
      setRejectRemarks('');
      setNotice({ type: 'success', message: 'Expense request rejected.' });
      refreshAll();
    } catch (err) {
      setRejectError(err?.message || 'Failed to reject expense request.');
    } finally {
      setRejectSaving(false);
    }
  }

  // Payment Handler
  function openPayModal(request) {
    setPayTarget(request);
    setPayForm({
      amountPaid: String(request.amount),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: 'BANK_TRANSFER',
      paymentReference: '',
      remarks: '',
    });
    setPayError('');
  }

  async function handlePaySubmit(e) {
    e.preventDefault();
    if (!payTarget) return;
    setPayError('');
    if (!payForm.paymentDate || !payForm.paymentMode) {
      setPayError('Payment date and mode are required.');
      return;
    }
    if (payForm.amountPaid && Number(payForm.amountPaid) <= 0) {
      setPayError('Amount paid must be greater than 0.');
      return;
    }

    setPaySaving(true);
    try {
      await payExpenseRequest(payTarget.id, {
        amountPaid: payForm.amountPaid ? Number(payForm.amountPaid) : undefined,
        paymentDate: payForm.paymentDate,
        paymentMode: payForm.paymentMode,
        paymentReference: payForm.paymentReference.trim() || undefined,
        remarks: payForm.remarks.trim() || undefined,
      });
      setPayTarget(null);
      setNotice({ type: 'success', message: 'Expense payment recorded successfully.' });
      refreshAll();
    } catch (err) {
      setPayError(err?.message || 'Failed to record expense payment.');
    } finally {
      setPaySaving(false);
    }
  }

  const fyLabel = selectedFy === 'ALL' ? 'All Financial Years' : `FY ${selectedFy}`;

  return (
    <PageContainer
      title="Expense & Invoice Management"
      description={`Maker-Checker approvals, invoice metadata, and recorded society spending — ${fyLabel}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Filter by financial year"
              value={selectedFy}
              onChange={(e) => {
                setSelectedFy(e.target.value);
                setReqPage(1);
                setExpPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-700"
            >
              {fyOptions.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
              <option value="ALL">All Financial Years</option>
            </select>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {canCreateOrPay && (
            <button
              type="button"
              onClick={openCreateRequest}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="w-4 h-4" />
              <span>New Expense Request</span>
            </button>
          )}
        </div>
      }
    >
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      {/* Summary KPI Cards */}
      {summaryError && (
        <ErrorMessage
          title="Unable to load expense summary"
          message={summaryError}
          onRetry={loadSummary}
        />
      )}
      {summaryLoading ? (
        <Card>
          <LoadingSpinner label="Loading expense summary..." />
        </Card>
      ) : (
        summary && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Total Recorded Expenses</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatCurrency(summary.totalRecordedExpenses)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {summary.expenseCount || 0} paid record(s)
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Approved Expense Requests</p>
              <p className="text-xl font-bold text-sky-700 mt-1">
                {formatCurrency(summary.totalApprovedExpenses)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {summary.approvedRequestCount || 0} approved/paid request(s)
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Categories Tracked</p>
              <p className="text-xl font-bold text-navy-900 mt-1">{categories.length}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {vendors.length} registered vendor(s)
              </p>
            </Card>
          </div>
        )
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        {[
          { key: 'requests', label: `Requests & Approvals (${reqPagination.total})`, icon: FileText },
          { key: 'expenses', label: `Recorded Expenses (${expPagination.total})`, icon: Receipt },
          { key: 'categories', label: `Categories (${categories.length})`, icon: FolderPlus },
          { key: 'vendors', label: `Vendors (${vendors.length})`, icon: Store },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
              activeTab === key
                ? 'border-navy-900 text-navy-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* REQUESTS & APPROVALS TAB */}
      {activeTab === 'requests' && (
        <Card>
          {reqError && (
            <ErrorMessage title="Failed to load requests" message={reqError} onRetry={loadRequests} />
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <select
              aria-label="Filter requests by status"
              value={reqStatusFilter}
              onChange={(e) => {
                setReqStatusFilter(e.target.value);
                setReqPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Statuses</option>
              {REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter requests by category"
              value={reqCategoryFilter}
              onChange={(e) => {
                setReqCategoryFilter(e.target.value);
                setReqPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {reqLoading ? (
            <LoadingSpinner label="Loading expense requests..." />
          ) : requests.length === 0 ? (
            <EmptyState
              title="No expense requests found"
              description="Adjust filters or create a new expense request."
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Request</th>
                      <th className="py-3 pr-4">Category / Vendor</th>
                      <th className="py-3 pr-4">Maker</th>
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4 text-right">Amount</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {requests.map((r) => {
                      const isMaker = r.requestedBy === user?.id;
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/80">
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">{r.title}</p>
                            <p className="text-[11px] text-slate-500">{r.requestNumber}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs whitespace-nowrap">
                            <p className="text-slate-800 font-medium">{r.categoryName}</p>
                            <p className="text-slate-500">{r.vendorName || 'Direct / No Vendor'}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                            {r.requestedByName}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                            {formatShortDate(r.expenseDate)}
                          </td>
                          <td className="py-3 pr-4 text-right font-semibold text-slate-900 whitespace-nowrap">
                            {formatCurrency(r.amount)}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleViewRequest(r.id)}
                                title="View Details & Invoices"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {canCreateOrPay && r.status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => openEditRequest(r)}
                                  title="Edit Request"
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                              )}
                              {canCreateOrPay && (
                                <button
                                  type="button"
                                  onClick={() => openInvoiceModal(r)}
                                  title="Attach Invoice Metadata"
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                              )}
                              {canApproveOrReject && r.status === 'PENDING' && !isMaker && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setApproveTarget(r);
                                      setApproveRemarks('');
                                    }}
                                    title="Approve Request"
                                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectTarget(r);
                                      setRejectRemarks('');
                                      setRejectError('');
                                    }}
                                    title="Reject Request"
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                  >
                                    <XCircle className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              {canCreateOrPay && r.status === 'APPROVED' && (
                                <button
                                  type="button"
                                  onClick={() => openPayModal(r)}
                                  title="Record Expense Payment"
                                  className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-navy-800"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Pay</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {reqPagination.page} of {reqPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reqPage <= 1}
                    onClick={() => setReqPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={reqPage >= reqPagination.totalPages}
                    onClick={() => setReqPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* RECORDED EXPENSES TAB */}
      {activeTab === 'expenses' && (
        <Card>
          {expError && (
            <ErrorMessage
              title="Failed to load recorded expenses"
              message={expError}
              onRetry={loadExpenses}
            />
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <select
              aria-label="Filter expenses by category"
              value={expCategoryFilter}
              onChange={(e) => {
                setExpCategoryFilter(e.target.value);
                setExpPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Start date"
              value={expStartDate}
              onChange={(e) => {
                setExpStartDate(e.target.value);
                setExpPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            />
            <input
              type="date"
              aria-label="End date"
              value={expEndDate}
              onChange={(e) => {
                setExpEndDate(e.target.value);
                setExpPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            />
          </div>

          {expLoading ? (
            <LoadingSpinner label="Loading recorded expenses..." />
          ) : expenses.length === 0 ? (
            <EmptyState
              title="No recorded expenses found"
              description="Approved and paid expense requests appear here."
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Expense</th>
                      <th className="py-3 pr-4">Category / Vendor</th>
                      <th className="py-3 pr-4">Mode / Ref</th>
                      <th className="py-3 pr-4 text-right">Amount Paid</th>
                      <th className="py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatShortDate(e.paymentDate)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{e.requestTitle}</p>
                          <p className="text-[11px] text-slate-500">{e.requestNumber}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap">
                          <p className="font-medium text-slate-800">{e.categoryName}</p>
                          <p className="text-slate-500">{e.vendorName || 'Direct'}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {e.paymentMode}
                          {e.paymentReference ? ` • ${e.paymentReference}` : ''}
                        </td>
                        <td className="py-3 pr-4 text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(e.amountPaid)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleViewExpense(e.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="View Expense Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {expPagination.page} of {expPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={expPage <= 1}
                    onClick={() => setExpPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={expPage >= expPagination.totalPages}
                    onClick={() => setExpPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <Card
          title="Expense Categories"
          action={
            canCreateOrPay && (
              <button
                type="button"
                onClick={() => {
                  setCatError('');
                  setCatModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Category</span>
              </button>
            )
          }
        >
          {metaLoading ? (
            <LoadingSpinner label="Loading categories..." />
          ) : categories.length === 0 ? (
            <EmptyState title="No categories yet" description="Add expense categories to begin." />
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="min-w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 pr-4">Description</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{c.description || '—'}</td>
                      <td className="py-3">
                        <span className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          {c.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* VENDORS TAB */}
      {activeTab === 'vendors' && (
        <Card
          title="Registered Vendors"
          action={
            canCreateOrPay && (
              <button
                type="button"
                onClick={() => {
                  setVendorError('');
                  setVendorModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Vendor</span>
              </button>
            )
          }
        >
          {metaLoading ? (
            <LoadingSpinner label="Loading vendors..." />
          ) : vendors.length === 0 ? (
            <EmptyState title="No vendors yet" description="Add service vendors to track bills." />
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="min-w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Vendor</th>
                    <th className="py-3 pr-4">Service</th>
                    <th className="py-3 pr-4">Phone</th>
                    <th className="py-3 pr-4">Recurring</th>
                    <th className="py-3 text-right">Default Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendors.map((v) => (
                    <tr key={v.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                        {v.name}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{v.serviceType}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{v.phone}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        {v.isRecurring ? v.recurringCycle : 'One-time'}
                      </td>
                      <td className="py-3 text-right text-xs font-medium text-slate-800">
                        {v.defaultAmount !== null ? formatCurrency(v.defaultAmount) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Create Category Modal */}
      <Modal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Add Expense Category"
        size="sm"
      >
        <form onSubmit={handleCategorySubmit} className="space-y-4">
          {catError && <ErrorMessage title="Validation Error" message={catError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
            <input
              type="text"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={catSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {catSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Category</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Vendor Modal */}
      <Modal
        isOpen={vendorModalOpen}
        onClose={() => setVendorModalOpen(false)}
        title="Add Vendor"
      >
        <form onSubmit={handleVendorSubmit} className="space-y-4">
          {vendorError && <ErrorMessage title="Validation Error" message={vendorError} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor Name *</label>
              <input
                type="text"
                value={vendorForm.name}
                onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Service Type *</label>
              <input
                type="text"
                value={vendorForm.serviceType}
                onChange={(e) => setVendorForm({ ...vendorForm, serviceType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                value={vendorForm.phone}
                onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={vendorForm.email}
                onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Recurring Cycle</label>
              <select
                value={vendorForm.recurringCycle}
                onChange={(e) =>
                  setVendorForm({
                    ...vendorForm,
                    recurringCycle: e.target.value,
                    isRecurring: e.target.value !== 'NONE',
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {RECURRING_CYCLES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Amount (₹)
              </label>
              <input
                type="number"
                min="0"
                value={vendorForm.defaultAmount}
                onChange={(e) => setVendorForm({ ...vendorForm, defaultAmount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVendorModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={vendorSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {vendorSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Vendor</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Create/Edit Expense Request Modal */}
      <Modal
        isOpen={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        title={editingRequest ? 'Edit Pending Expense Request' : 'New Expense Request'}
      >
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          {reqFormError && <ErrorMessage title="Validation Error" message={reqFormError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              value={reqForm.title}
              onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={reqForm.categoryId}
                onChange={(e) => setReqForm({ ...reqForm, categoryId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor</label>
              <select
                value={reqForm.vendorId}
                onChange={(e) => setReqForm({ ...reqForm, vendorId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">None / Direct</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Requested Amount (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={reqForm.amount}
                onChange={(e) => setReqForm({ ...reqForm, amount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expense Date *
              </label>
              <input
                type="date"
                value={reqForm.expenseDate}
                onChange={(e) => setReqForm({ ...reqForm, expenseDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Linked Activity (Optional — Approved Cost-Related)
            </label>
            <select
              value={reqForm.activityId}
              onChange={(e) => setReqForm({ ...reqForm, activityId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">None / General Expense</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.financialYear} • Est. {formatCurrency(a.estimatedCost)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows="2"
              value={reqForm.description}
              onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={reqForm.isRecurring}
              onChange={(e) => setReqForm({ ...reqForm, isRecurring: e.target.checked })}
            />
            <span>Mark as recurring expense</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReqModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reqSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {reqSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingRequest ? 'Update Request' : 'Submit Request'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Attach Invoice Metadata Modal */}
      <Modal
        isOpen={Boolean(invoiceTarget)}
        onClose={() => setInvoiceTarget(null)}
        title="Attach Invoice Metadata"
        subtitle="Note: Backend stores invoice metadata & file path only (no binary upload)."
      >
        <form onSubmit={handleInvoiceSubmit} className="space-y-4">
          {invoiceError && <ErrorMessage title="Invoice Error" message={invoiceError} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Number *
              </label>
              <input
                type="text"
                value={invoiceForm.invoiceNumber}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Date *
              </label>
              <input
                type="date"
                value={invoiceForm.invoiceDate}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">File Name *</label>
              <input
                type="text"
                placeholder="bill_april.pdf"
                value={invoiceForm.fileName}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, fileName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                File Size (bytes) *
              </label>
              <input
                type="number"
                min="1"
                value={invoiceForm.fileSizeBytes}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, fileSizeBytes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">File Path *</label>
            <input
              type="text"
              placeholder="/uploads/invoices/2026-2027/bill_april.pdf"
              value={invoiceForm.filePath}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, filePath: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">MIME Type *</label>
            <input
              type="text"
              value={invoiceForm.mimeType}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, mimeType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInvoiceTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={invoiceSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {invoiceSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Attach Metadata</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        onConfirm={handleConfirmApprove}
        loading={approveSaving}
        confirmVariant="primary"
        confirmLabel="Approve Request"
        title="Approve Expense Request"
        message={
          approveTarget
            ? `Approve "${approveTarget.title}" for ${formatCurrency(approveTarget.amount)}? Only approved requests can be disbursed as recorded expenses.`
            : ''
        }
      />

      {/* Reject Modal (requires remarks) */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Expense Request"
        size="sm"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          {rejectError && <ErrorMessage title="Rejection Error" message={rejectError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Rejection Reason *
            </label>
            <textarea
              rows="3"
              value={rejectRemarks}
              onChange={(e) => setRejectRemarks(e.target.value)}
              placeholder="Explain why this request is rejected..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={rejectSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {rejectSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Reject Request</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Expense Payment Modal */}
      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Record Expense Payment"
        subtitle={
          payTarget ? `${payTarget.title} • Approved: ${formatCurrency(payTarget.amount)}` : ''
        }
      >
        <form onSubmit={handlePaySubmit} className="space-y-4">
          {payError && <ErrorMessage title="Payment Error" message={payError} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Paid (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={payForm.amountPaid}
                onChange={(e) => setPayForm({ ...payForm, amountPaid: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                value={payForm.paymentDate}
                onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode *
              </label>
              <select
                value={payForm.paymentMode}
                onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Reference / UTR
              </label>
              <input
                type="text"
                value={payForm.paymentReference}
                onChange={(e) => setPayForm({ ...payForm, paymentReference: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={payForm.remarks}
              onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={paySaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {paySaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm Payment</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Request Details Modal */}
      <Modal
        isOpen={Boolean(viewRequestDetail)}
        onClose={() => setViewRequestDetail(null)}
        title="Expense Request Details"
        size="lg"
      >
        {viewRequestLoading ? (
          <LoadingSpinner label="Loading request details..." />
        ) : (
          viewRequestDetail?.request && (
            <div className="space-y-5">
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <dt className="text-slate-500">Request #</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {viewRequestDetail.request.requestNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Category</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {viewRequestDetail.request.categoryName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Amount</dt>
                  <dd className="font-bold text-slate-900 mt-0.5">
                    {formatCurrency(viewRequestDetail.request.amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Maker</dt>
                  <dd className="font-medium mt-0.5">
                    {viewRequestDetail.request.requestedByName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status</dt>
                  <dd className="font-semibold mt-0.5">{viewRequestDetail.request.status}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Financial Year</dt>
                  <dd className="font-medium mt-0.5">{viewRequestDetail.request.financialYear}</dd>
                </div>
                {viewRequestDetail.request.activityId && (
                  <div className="col-span-2 sm:col-span-3">
                    <dt className="text-slate-500">Linked Activity</dt>
                    <dd className="font-medium text-navy-800 mt-0.5">
                      {activities.find((a) => a.id === viewRequestDetail.request.activityId)?.title ||
                        `Activity #${viewRequestDetail.request.activityId}`}
                    </dd>
                  </div>
                )}
              </dl>

              {viewRequestDetail.approval && (
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <p className="font-semibold text-slate-800">
                    Checker Decision: {viewRequestDetail.approval.decision} by{' '}
                    {viewRequestDetail.approval.checkerName}
                  </p>
                  {viewRequestDetail.approval.remarks && (
                    <p className="text-slate-600 mt-1">
                      Remarks: {viewRequestDetail.approval.remarks}
                    </p>
                  )}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Invoices ({viewRequestDetail.invoices?.length || 0})
                </h3>
                {(viewRequestDetail.invoices || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No invoice metadata attached.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Invoice #</th>
                          <th className="py-2 pr-3 font-semibold">Date</th>
                          <th className="py-2 pr-3 font-semibold">File Name</th>
                          <th className="py-2 font-semibold">MIME / Size</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {viewRequestDetail.invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="py-2 pr-3 font-medium">{inv.invoiceNumber}</td>
                            <td className="py-2 pr-3">{formatShortDate(inv.invoiceDate)}</td>
                            <td className="py-2 pr-3">{inv.fileName}</td>
                            <td className="py-2 text-slate-500">
                              {inv.mimeType} ({inv.fileSizeBytes} B)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </Modal>

      {/* Recorded Expense Details Modal */}
      <Modal
        isOpen={Boolean(viewExpense)}
        onClose={() => setViewExpense(null)}
        title="Recorded Expense Details"
        size="sm"
      >
        {viewExpense && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Title</dt>
              <dd className="font-semibold text-right">{viewExpense.requestTitle}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Category</dt>
              <dd>{viewExpense.categoryName}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Vendor</dt>
              <dd>{viewExpense.vendorName || 'Direct'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Amount Paid</dt>
              <dd className="font-bold">{formatCurrency(viewExpense.amountPaid)}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Payment Mode</dt>
              <dd>{viewExpense.paymentMode}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Reference</dt>
              <dd>{viewExpense.paymentReference || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Paid Date</dt>
              <dd>{formatShortDate(viewExpense.paymentDate)}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </PageContainer>
  );
}
