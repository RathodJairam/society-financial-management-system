import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  History,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  fetchFamilyMaintenanceDues,
  fetchFamilyMaintenancePayments,
} from '../services/maintenanceService';
import {
  formatShortDate,
  getCurrentFinancialYear,
  getFinancialYearOptions,
} from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';

const STATUS_BADGE = {
  PAID: 'bg-emerald-50 text-emerald-700',
  PARTIAL: 'bg-sky-50 text-sky-700',
  PENDING: 'bg-slate-100 text-slate-700',
  OVERDUE: 'bg-rose-50 text-rose-700',
};

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function MyMaintenancePage() {
  const { user } = useAuth();
  const familyId = user?.familyId || null;

  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());
  const [activeTab, setActiveTab] = useState('dues');

  const [dues, setDues] = useState([]);
  const [summary, setSummary] = useState({
    totalDue: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    totalLateFees: 0,
  });
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(Boolean(familyId));
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!familyId) return;
    setLoading(true);
    setError('');
    try {
      const duesParams = { page: 1, limit: 24 };
      if (selectedFy !== 'ALL') duesParams.financialYear = selectedFy;

      const [duesRes, payRes] = await Promise.all([
        fetchFamilyMaintenanceDues(familyId, duesParams),
        fetchFamilyMaintenancePayments(familyId, { page: 1, limit: 24 }),
      ]);

      setDues(duesRes?.data?.dues || []);
      setSummary(
        duesRes?.data?.summary || {
          totalDue: 0,
          totalPaid: 0,
          totalOutstanding: 0,
          totalLateFees: 0,
        }
      );
      setPayments(payRes?.data?.payments || []);
    } catch (err) {
      setError(err?.message || 'Unable to load your maintenance information.');
    } finally {
      setLoading(false);
    }
  }, [familyId, selectedFy]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const flatLabel = user?.family
    ? `${user.family.wing}-${user.family.flatNumber}`
    : null;

  return (
    <PageContainer
      title="My Maintenance"
      description={
        flatLabel
          ? `Maintenance dues and payment history for Flat ${flatLabel}`
          : "View your flat's monthly maintenance bills, due dates, and payment history."
      }
      actions={
        familyId && (
          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                aria-label="Filter by financial year"
                value={selectedFy}
                onChange={(e) => setSelectedFy(e.target.value)}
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
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        )
      }
    >
      {!familyId ? (
        <Card>
          <EmptyState
            title="No flat / family linked to your account"
            description="Your login account is not currently linked to an active family record. Please contact the Society Administrator to link your flat."
          />
        </Card>
      ) : (
        <>
          {error && (
            <ErrorMessage title="Unable to load maintenance" message={error} onRetry={loadData} />
          )}

          {/* Resident Financial Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <div className="flex items-center gap-2 text-slate-500">
                <Wallet className="w-4 h-4 text-navy-700" />
                <p className="text-xs font-medium">Total Maintenance Due</p>
              </div>
              <p className="text-xl font-bold text-slate-900 mt-1.5">
                {formatCurrency(summary.totalDue)}
              </p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <p className="text-xs font-medium">Total Paid</p>
              </div>
              <p className="text-xl font-bold text-emerald-700 mt-1.5">
                {formatCurrency(summary.totalPaid)}
              </p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-amber-700">
                <AlertTriangle className="w-4 h-4" />
                <p className="text-xs font-medium">Outstanding Balance</p>
              </div>
              <p className="text-xl font-bold text-amber-700 mt-1.5">
                {formatCurrency(summary.totalOutstanding)}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Late Fees (₹100 Rule)</p>
              <p className="text-xl font-bold text-rose-700 mt-1.5">
                {formatCurrency(summary.totalLateFees)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Due date: 10th of each month</p>
            </Card>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('dues')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 ${
                activeTab === 'dues'
                  ? 'border-navy-900 text-navy-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Wallet className="w-4 h-4" />
              <span>My Dues ({dues.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 ${
                activeTab === 'payments'
                  ? 'border-navy-900 text-navy-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Payment History ({payments.length})</span>
            </button>
          </div>

          <Card>
            {loading ? (
              <LoadingSpinner label="Loading your maintenance records..." />
            ) : activeTab === 'dues' ? (
              dues.length === 0 ? (
                <EmptyState
                  title="No maintenance dues found"
                  description="No maintenance bills have been generated for the selected financial year."
                />
              ) : (
                <div className="overflow-x-auto -mx-5 px-5">
                  <table className="min-w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pr-4">Period</th>
                        <th className="py-3 pr-4">Due Date</th>
                        <th className="py-3 pr-4 text-right">Base</th>
                        <th className="py-3 pr-4 text-right">Late Fee</th>
                        <th className="py-3 pr-4 text-right">Total Due</th>
                        <th className="py-3 pr-4 text-right">Paid</th>
                        <th className="py-3 pr-4 text-right">Outstanding</th>
                        <th className="py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dues.map((d) => (
                        <tr key={d.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-medium whitespace-nowrap">
                            {MONTH_NAMES[d.billingMonth - 1]} {d.billingYear}
                            <span className="block text-[11px] text-slate-400">
                              FY {d.financialYear}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                            {formatShortDate(d.dueDate)}
                          </td>
                          <td className="py-3 pr-4 text-right text-xs text-slate-700">
                            {formatCurrency(d.baseAmount)}
                          </td>
                          <td className="py-3 pr-4 text-right text-xs text-rose-700">
                            {formatCurrency(d.lateFee)}
                          </td>
                          <td className="py-3 pr-4 text-right font-medium text-slate-900">
                            {formatCurrency(d.totalDue)}
                          </td>
                          <td className="py-3 pr-4 text-right text-emerald-700 font-medium">
                            {formatCurrency(d.paidAmount)}
                          </td>
                          <td className="py-3 pr-4 text-right font-semibold text-amber-700">
                            {formatCurrency(d.outstandingAmount)}
                          </td>
                          <td className="py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                STATUS_BADGE[d.status] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {d.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : payments.length === 0 ? (
              <EmptyState
                title="No payments recorded yet"
                description="Your completed and partial maintenance payments will appear here."
              />
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Payment Date</th>
                      <th className="py-3 pr-4">Billing Period</th>
                      <th className="py-3 pr-4">Mode</th>
                      <th className="py-3 pr-4">Reference</th>
                      <th className="py-3 text-right">Amount Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatShortDate(p.paymentDate)}
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                          {MONTH_NAMES[p.billingMonth - 1]} {p.billingYear} (FY {p.financialYear})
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
            )}
          </Card>
        </>
      )}
    </PageContainer>
  );
}
