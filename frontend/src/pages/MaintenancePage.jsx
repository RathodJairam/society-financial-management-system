import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Users,
  Wallet,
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
import {
  fetchMaintenanceDefaulters,
  fetchMaintenanceDueById,
  fetchMaintenanceDues,
  fetchMaintenancePayments,
  fetchMaintenanceSummary,
  generateMonthlyDuesRequest,
  recordMaintenancePaymentRequest,
} from '../services/maintenanceService';
import {
  formatShortDate,
  getCurrentFinancialYear,
  getFinancialYearOptions,
} from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';
import { ROLES } from '../utils/roles';

const MONTHS = [
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
];

const PAYMENT_MODES = ['UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD'];
const DUE_STATUSES = ['PENDING', 'PARTIAL', 'PAID', 'OVERDUE'];

const STATUS_BADGE = {
  PAID: 'bg-emerald-50 text-emerald-700',
  PARTIAL: 'bg-sky-50 text-sky-700',
  PENDING: 'bg-slate-100 text-slate-700',
  OVERDUE: 'bg-rose-50 text-rose-700',
};

function getMonthName(monthNum) {
  return MONTHS.find((m) => m.value === Number(monthNum))?.label || String(monthNum);
}

function getBillingYearForFyMonth(fy, month) {
  if (!fy || fy === 'ALL') return new Date().getFullYear();
  const [startYear, endYear] = fy.split('-').map(Number);
  return Number(month) >= 4 ? startYear : endYear;
}

export function MaintenancePage() {
  const { role } = useAuth();
  const canManage = role === ROLES.ADMIN || role === ROLES.TREASURER;

  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());
  const [activeTab, setActiveTab] = useState('dues');
  const [notice, setNotice] = useState(null);

  // Summary state
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  // Dues state
  const [dues, setDues] = useState([]);
  const [duesPagination, setDuesPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [duesPage, setDuesPage] = useState(1);
  const [duesMonthFilter, setDuesMonthFilter] = useState('');
  const [duesStatusFilter, setDuesStatusFilter] = useState('');
  const [duesLoading, setDuesLoading] = useState(true);
  const [duesError, setDuesError] = useState('');

  // Payments state
  const [payments, setPayments] = useState([]);
  const [paymentsPagination, setPaymentsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentModeFilter, setPaymentModeFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState('');

  // Defaulters state
  const [defaulters, setDefaulters] = useState([]);
  const [defaultersPagination, setDefaultersPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [defaultersPage, setDefaultersPage] = useState(1);
  const [defaultersLoading, setDefaultersLoading] = useState(true);
  const [defaultersError, setDefaultersError] = useState('');

  // Generate Dues Modal & Confirm
  const [genOpen, setGenOpen] = useState(false);
  const [genFy, setGenFy] = useState(() => getCurrentFinancialYear());
  const [genMonth, setGenMonth] = useState(() => new Date().getMonth() + 1);
  const [genConfirmOpen, setGenConfirmOpen] = useState(false);
  const [genSubmitting, setGenSubmitting] = useState(false);
  const [genError, setGenError] = useState('');

  // Due Details Modal
  const [viewDueDetail, setViewDueDetail] = useState(null);
  const [viewDueLoading, setViewDueLoading] = useState(false);

  // Record Payment Modal
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState(() => ({
    amountPaid: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: 'UPI',
    referenceNumber: '',
    remarks: '',
  }));
  const [payError, setPayError] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const params = {};
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      const res = await fetchMaintenanceSummary(params);
      setSummary(res?.data || null);
    } catch (err) {
      setSummaryError(err?.message || 'Unable to load maintenance summary.');
    } finally {
      setSummaryLoading(false);
    }
  }, [selectedFy]);

  const loadDues = useCallback(async () => {
    setDuesLoading(true);
    setDuesError('');
    try {
      const params = { page: duesPage, limit: 10 };
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      if (duesMonthFilter) params.billingMonth = Number(duesMonthFilter);
      if (duesStatusFilter) params.status = duesStatusFilter;
      const res = await fetchMaintenanceDues(params);
      setDues(res?.data?.dues || []);
      setDuesPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setDuesError(err?.message || 'Unable to load maintenance dues.');
    } finally {
      setDuesLoading(false);
    }
  }, [duesPage, selectedFy, duesMonthFilter, duesStatusFilter]);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true);
    setPaymentsError('');
    try {
      const params = { page: paymentsPage, limit: 10 };
      if (paymentModeFilter) params.paymentMode = paymentModeFilter;
      if (startDateFilter) params.startDate = startDateFilter;
      if (endDateFilter) params.endDate = endDateFilter;
      const res = await fetchMaintenancePayments(params);
      setPayments(res?.data?.payments || []);
      setPaymentsPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setPaymentsError(err?.message || 'Unable to load payment history.');
    } finally {
      setPaymentsLoading(false);
    }
  }, [paymentsPage, paymentModeFilter, startDateFilter, endDateFilter]);

  const loadDefaulters = useCallback(async () => {
    setDefaultersLoading(true);
    setDefaultersError('');
    try {
      const params = { page: defaultersPage, limit: 10 };
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      const res = await fetchMaintenanceDefaulters(params);
      setDefaulters(res?.data?.defaulters || []);
      setDefaultersPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setDefaultersError(err?.message || 'Unable to load defaulters.');
    } finally {
      setDefaultersLoading(false);
    }
  }, [defaultersPage, selectedFy]);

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
      if (active) loadDues();
    });
    return () => {
      active = false;
    };
  }, [loadDues]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPayments();
    });
    return () => {
      active = false;
    };
  }, [loadPayments]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadDefaulters();
    });
    return () => {
      active = false;
    };
  }, [loadDefaulters]);

  function refreshAll() {
    loadSummary();
    loadDues();
    loadPayments();
    loadDefaulters();
  }

  async function handleConfirmGenerate() {
    const billingYear = getBillingYearForFyMonth(genFy, genMonth);
    setGenSubmitting(true);
    setGenError('');
    try {
      const res = await generateMonthlyDuesRequest({ billingYear, billingMonth: genMonth });
      const data = res?.data;
      setGenConfirmOpen(false);
      setGenOpen(false);
      setNotice({
        type: 'success',
        message: `Generated ${data?.generatedCount || 0} maintenance due(s) for ${getMonthName(genMonth)} ${billingYear} (due date: ${data?.dueDate}).`,
      });
      refreshAll();
    } catch (err) {
      setGenConfirmOpen(false);
      setGenError(err?.message || 'Failed to generate monthly maintenance dues.');
    } finally {
      setGenSubmitting(false);
    }
  }

  async function handleViewDue(dueId) {
    setViewDueLoading(true);
    setViewDueDetail({ due: null, payments: [] });
    try {
      const res = await fetchMaintenanceDueById(dueId);
      setViewDueDetail(res?.data || null);
    } catch (err) {
      setViewDueDetail(null);
      setNotice({ type: 'error', message: err?.message || 'Unable to load due details.' });
    } finally {
      setViewDueLoading(false);
    }
  }

  function openPaymentModal(due) {
    setPayTarget(due);
    setPayForm({
      amountPaid: String(due.outstandingAmount),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: 'UPI',
      referenceNumber: '',
      remarks: '',
    });
    setPayError('');
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    if (!payTarget) return;
    setPayError('');

    const amt = Number(payForm.amountPaid);
    if (!payForm.amountPaid || Number.isNaN(amt) || amt <= 0) {
      setPayError('Payment amount must be greater than 0.');
      return;
    }
    if (amt > Number(payTarget.outstandingAmount) && Number(payTarget.lateFee) > 0) {
      setPayError(
        `Payment amount cannot exceed outstanding balance (${formatCurrency(payTarget.outstandingAmount)}).`
      );
      return;
    }

    setPaySubmitting(true);
    try {
      const res = await recordMaintenancePaymentRequest({
        dueId: payTarget.id,
        amountPaid: amt,
        paymentDate: payForm.paymentDate,
        paymentMode: payForm.paymentMode,
        referenceNumber: payForm.referenceNumber.trim() || undefined,
        remarks: payForm.remarks.trim() || undefined,
      });
      const updatedDue = res?.data?.due;
      setPayTarget(null);
      setNotice({
        type: 'success',
        message: `Payment of ${formatCurrency(amt)} recorded. Updated balance: ${formatCurrency(updatedDue?.outstandingAmount ?? 0)} (${updatedDue?.status}).`,
      });
      refreshAll();
    } catch (err) {
      setPayError(err?.message || 'Failed to record payment.');
    } finally {
      setPaySubmitting(false);
    }
  }

  const fyLabel = selectedFy === 'ALL' ? 'All Financial Years' : `FY ${selectedFy}`;

  return (
    <PageContainer
      title="Maintenance Management"
      description={`Monthly billing (due on 10th • ₹100 late fee) — ${fyLabel}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Filter by financial year"
              value={selectedFy}
              onChange={(e) => {
                setSelectedFy(e.target.value);
                setDuesPage(1);
                setDefaultersPage(1);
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
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setGenError('');
                setGenOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="w-4 h-4" />
              <span>Generate Monthly Dues</span>
            </button>
          )}
        </div>
      }
    >
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      {/* Summary KPI Cards */}
      {summaryError && (
        <ErrorMessage
          title="Unable to load summary"
          message={summaryError}
          onRetry={loadSummary}
        />
      )}
      {summaryLoading ? (
        <Card>
          <LoadingSpinner label="Loading maintenance summary..." />
        </Card>
      ) : (
        summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Generated</p>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {formatCurrency(summary.totalBilled)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Late fees: {formatCurrency(summary.totalLateFees)}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Collected</p>
              <p className="text-lg font-bold text-emerald-700 mt-1">
                {formatCurrency(summary.totalCollected)}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Outstanding</p>
              <p className="text-lg font-bold text-amber-700 mt-1">
                {formatCurrency(summary.totalOutstanding)}
              </p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <p className="text-xs font-medium">Paid Dues</p>
              </div>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {summary.statusCounts?.paid || 0}
              </p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-sky-700">
                <Wallet className="w-4 h-4" />
                <p className="text-xs font-medium">Partial Dues</p>
              </div>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {summary.statusCounts?.partial || 0}
              </p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="w-4 h-4" />
                <p className="text-xs font-medium">Unpaid / Overdue</p>
              </div>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {summary.statusCounts?.unpaid || 0}
              </p>
            </Card>
          </div>
        )
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('dues')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
            activeTab === 'dues'
              ? 'border-navy-900 text-navy-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>Maintenance Dues ({duesPagination.total})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
            activeTab === 'payments'
              ? 'border-navy-900 text-navy-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Payment History ({paymentsPagination.total})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('defaulters')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
            activeTab === 'defaulters'
              ? 'border-navy-900 text-navy-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Defaulters ({defaultersPagination.total})</span>
        </button>
      </div>

      {/* DUES TAB */}
      {activeTab === 'dues' && (
        <Card>
          {duesError && (
            <ErrorMessage title="Failed to load dues" message={duesError} onRetry={loadDues} />
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <select
              aria-label="Filter by month"
              value={duesMonthFilter}
              onChange={(e) => {
                setDuesMonthFilter(e.target.value);
                setDuesPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Months</option>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={duesStatusFilter}
              onChange={(e) => {
                setDuesStatusFilter(e.target.value);
                setDuesPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Statuses</option>
              {DUE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {duesLoading ? (
            <LoadingSpinner label="Loading maintenance dues..." />
          ) : dues.length === 0 ? (
            <EmptyState
              title="No maintenance dues found"
              description="Adjust filters or generate monthly maintenance dues."
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Flat / Family</th>
                      <th className="py-3 pr-4">Period</th>
                      <th className="py-3 pr-4">FY</th>
                      <th className="py-3 pr-4 text-right">Total Due</th>
                      <th className="py-3 pr-4 text-right">Paid</th>
                      <th className="py-3 pr-4 text-right">Outstanding</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {dues.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">
                            {d.wing}-{d.flatNumber}
                          </p>
                          <p className="text-xs text-slate-500">{d.headName}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700 whitespace-nowrap">
                          {getMonthName(d.billingMonth)} {d.billingYear}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {d.financialYear}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs font-medium text-slate-900">
                          {formatCurrency(d.totalDue)}
                          {d.lateFee > 0 && (
                            <span className="block text-[10px] text-amber-700">
                              +{formatCurrency(d.lateFee)} late
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs text-emerald-700 font-medium">
                          {formatCurrency(d.paidAmount)}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs text-amber-700 font-semibold">
                          {formatCurrency(d.outstandingAmount)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_BADGE[d.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewDue(d.id)}
                              title="View Due Details"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canManage && d.outstandingAmount > 0 && d.status !== 'PAID' && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(d)}
                                title="Record Payment"
                                className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-navy-800"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Pay</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {duesPagination.page} of {duesPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={duesPage <= 1}
                    onClick={() => setDuesPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={duesPage >= duesPagination.totalPages}
                    onClick={() => setDuesPage((p) => p + 1)}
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

      {/* PAYMENTS TAB */}
      {activeTab === 'payments' && (
        <Card>
          {paymentsError && (
            <ErrorMessage
              title="Failed to load payment history"
              message={paymentsError}
              onRetry={loadPayments}
            />
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <select
              aria-label="Filter by payment mode"
              value={paymentModeFilter}
              onChange={(e) => {
                setPaymentModeFilter(e.target.value);
                setPaymentsPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Modes</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Start date"
              value={startDateFilter}
              onChange={(e) => {
                setStartDateFilter(e.target.value);
                setPaymentsPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            />
            <input
              type="date"
              aria-label="End date"
              value={endDateFilter}
              onChange={(e) => {
                setEndDateFilter(e.target.value);
                setPaymentsPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            />
          </div>

          {paymentsLoading ? (
            <LoadingSpinner label="Loading payment history..." />
          ) : payments.length === 0 ? (
            <EmptyState
              title="No payment records found"
              description="Recorded maintenance payments will appear here."
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Flat / Family</th>
                      <th className="py-3 pr-4">Period</th>
                      <th className="py-3 pr-4">Mode</th>
                      <th className="py-3 pr-4">Reference</th>
                      <th className="py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatShortDate(p.paymentDate)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">
                            {p.wing}-{p.flatNumber}
                          </p>
                          <p className="text-xs text-slate-500">{p.headName}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {getMonthName(p.billingMonth)} {p.billingYear}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700 whitespace-nowrap">
                          {p.paymentMode}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {p.referenceNumber || '—'}
                        </td>
                        <td className="py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {formatCurrency(p.amountPaid)}
                          {p.isLatePayment && (
                            <span className="block text-[10px] text-amber-700 font-medium">
                              Late Payment
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {paymentsPagination.page} of {paymentsPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={paymentsPage <= 1}
                    onClick={() => setPaymentsPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={paymentsPage >= paymentsPagination.totalPages}
                    onClick={() => setPaymentsPage((p) => p + 1)}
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

      {/* DEFAULTERS TAB */}
      {activeTab === 'defaulters' && (
        <Card>
          {defaultersError && (
            <ErrorMessage
              title="Failed to load defaulters"
              message={defaultersError}
              onRetry={loadDefaulters}
            />
          )}

          {defaultersLoading ? (
            <LoadingSpinner label="Loading defaulters..." />
          ) : defaulters.length === 0 ? (
            <EmptyState
              title="No defaulters found"
              description={`All maintenance dues are settled for ${fyLabel}.`}
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Flat / Family</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3 pr-4 text-center">Unpaid Dues</th>
                      <th className="py-3 pr-4">Oldest Due Date</th>
                      <th className="py-3 pr-4 text-right">Total Paid</th>
                      <th className="py-3 text-right">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {defaulters.map((d) => (
                      <tr key={d.familyId} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">
                            {d.wing}-{d.flatNumber}
                          </p>
                          <p className="text-xs text-slate-500">{d.headName}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {d.phone}
                        </td>
                        <td className="py-3 pr-4 text-xs text-center font-semibold text-rose-700">
                          {d.unpaidDuesCount}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatShortDate(d.oldestDueDate)}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs text-emerald-700">
                          {formatCurrency(d.totalPaid)}
                        </td>
                        <td className="py-3 text-right font-bold text-rose-700 whitespace-nowrap">
                          {formatCurrency(d.totalOutstanding)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {defaultersPagination.page} of {defaultersPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={defaultersPage <= 1}
                    onClick={() => setDefaultersPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={defaultersPage >= defaultersPagination.totalPages}
                    onClick={() => setDefaultersPage((p) => p + 1)}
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

      {/* Generate Monthly Dues Modal */}
      <Modal
        isOpen={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Monthly Maintenance Dues"
        subtitle="Creates dues for all active families (due on the 10th)"
        size="sm"
      >
        <div className="space-y-4">
          {genError && <ErrorMessage title="Generation Failed" message={genError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Financial Year</label>
            <select
              value={genFy}
              onChange={(e) => setGenFy(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {fyOptions.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Month</label>
            <select
              value={genMonth}
              onChange={(e) => setGenMonth(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label} ({getBillingYearForFyMonth(genFy, m.value)})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGenOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setGenConfirmOpen(true)}
              className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              Continue
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirm Generate */}
      <ConfirmDialog
        isOpen={genConfirmOpen}
        onClose={() => setGenConfirmOpen(false)}
        onConfirm={handleConfirmGenerate}
        loading={genSubmitting}
        confirmVariant="primary"
        confirmLabel="Generate Dues"
        title="Confirm Due Generation"
        message={`Generate maintenance dues for ${getMonthName(genMonth)} ${getBillingYearForFyMonth(genFy, genMonth)} (FY ${genFy}) for all active families? Duplicate bills for the same period are automatically skipped/rejected.`}
      />

      {/* Record Payment Modal */}
      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Record Maintenance Payment"
        subtitle={
          payTarget
            ? `${payTarget.wing}-${payTarget.flatNumber} (${payTarget.headName}) • ${getMonthName(payTarget.billingMonth)} ${payTarget.billingYear}`
            : ''
        }
      >
        {payTarget && (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            {payError && <ErrorMessage title="Payment Error" message={payError} />}
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs flex justify-between">
              <span>Current Outstanding Balance:</span>
              <span className="font-bold text-slate-900">
                {formatCurrency(payTarget.outstandingAmount)}
              </span>
            </div>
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
                  Reference / UTR Number
                </label>
                <input
                  type="text"
                  value={payForm.referenceNumber}
                  onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
                  placeholder="Optional"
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
                placeholder="Optional note"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Note: If paid after the 10th due date and no late fee has been applied yet, the
              backend automatically adds the ₹100 late fee and recalculates payment status.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paySubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {paySubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Record Payment</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Due Details Modal */}
      <Modal
        isOpen={Boolean(viewDueDetail)}
        onClose={() => setViewDueDetail(null)}
        title="Maintenance Due Details"
        size="lg"
      >
        {viewDueLoading ? (
          <LoadingSpinner label="Loading due details..." />
        ) : (
          viewDueDetail?.due && (
            <div className="space-y-5">
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <dt className="text-slate-500">Flat / Family</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {viewDueDetail.due.wing}-{viewDueDetail.due.flatNumber} •{' '}
                    {viewDueDetail.due.headName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Period / FY</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {getMonthName(viewDueDetail.due.billingMonth)} {viewDueDetail.due.billingYear}{' '}
                    ({viewDueDetail.due.financialYear})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Due Date</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {formatShortDate(viewDueDetail.due.dueDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Base + Late Fee</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {formatCurrency(viewDueDetail.due.baseAmount)} +{' '}
                    {formatCurrency(viewDueDetail.due.lateFee)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Paid Amount</dt>
                  <dd className="font-semibold text-emerald-700 mt-0.5">
                    {formatCurrency(viewDueDetail.due.paidAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Outstanding</dt>
                  <dd className="font-bold text-amber-700 mt-0.5">
                    {formatCurrency(viewDueDetail.due.outstandingAmount)} ({viewDueDetail.due.status})
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Linked Payments ({viewDueDetail.payments?.length || 0})
                </h3>
                {(viewDueDetail.payments || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">No payments recorded for this due.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Date</th>
                          <th className="py-2 pr-3 font-semibold">Mode</th>
                          <th className="py-2 pr-3 font-semibold">Reference</th>
                          <th className="py-2 text-right font-semibold">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {viewDueDetail.payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 pr-3">{formatShortDate(p.paymentDate)}</td>
                            <td className="py-2 pr-3">{p.paymentMode}</td>
                            <td className="py-2 pr-3 text-slate-500">
                              {p.referenceNumber || '—'}
                            </td>
                            <td className="py-2 text-right font-semibold text-emerald-700">
                              {formatCurrency(p.amountPaid)}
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
    </PageContainer>
  );
}
