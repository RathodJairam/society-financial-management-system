import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  Percent,
  PiggyBank,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Card } from '../components/ui/Card';
import {
  fetchBudgetAnalytics,
  fetchDashboardOverview,
  fetchExpenseAnalytics,
  fetchMaintenanceAnalytics,
  fetchMonthlyReport,
  fetchRecentTransactions,
} from '../services/dashboardService';
import { formatShortDate, getCurrentFinancialYear, getFinancialYearOptions } from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';

const CATEGORY_COLORS = [
  '#163056',
  '#255594',
  '#3b82f6',
  '#0ea5e9',
  '#64748b',
  '#94a3b8',
];

export function DashboardPage() {
  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState([]);
  const [expenseAnalytics, setExpenseAnalytics] = useState(null);
  const [maintenanceAnalytics, setMaintenanceAnalytics] = useState(null);
  const [budgetAnalytics, setBudgetAnalytics] = useState(null);

  const [txPage, setTxPage] = useState(1);
  const [txLoading, setTxLoading] = useState(true);
  const [txError, setTxError] = useState('');
  const [txData, setTxData] = useState({ transactions: [], pagination: { page: 1, totalPages: 1, total: 0 } });

  const loadDashboardData = useCallback(async (fy) => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, mrRes, expRes, maintRes, budRes] = await Promise.all([
        fetchDashboardOverview(fy),
        fetchMonthlyReport(fy),
        fetchExpenseAnalytics(fy),
        fetchMaintenanceAnalytics(fy),
        fetchBudgetAnalytics(fy),
      ]);

      setOverview(ovRes?.data || null);
      setMonthlyReport(mrRes?.data?.months || []);
      setExpenseAnalytics(expRes?.data || null);
      setMaintenanceAnalytics(maintRes?.data || null);
      setBudgetAnalytics(budRes?.data || null);
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard financial data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async (page) => {
    setTxLoading(true);
    setTxError('');
    try {
      const res = await fetchRecentTransactions(page, 5);
      setTxData({
        transactions: res?.data?.transactions || [],
        pagination: res?.data?.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setTxError(err?.message || 'Failed to load recent transactions.');
    } finally {
      setTxLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData(selectedFy);
  }, [selectedFy, loadDashboardData]);

  useEffect(() => {
    loadTransactions(txPage);
  }, [txPage, loadTransactions]);

  const kpiCards = useMemo(() => {
    if (!overview) return [];
    const { maintenance, expenses, budget } = overview;
    return [
      {
        label: 'Maintenance Generated',
        value: formatCurrency(maintenance?.totalGenerated),
        hint: `${maintenance?.paidFamilies || 0} paid • ${maintenance?.unpaidDefaulterFamilies || 0} unpaid`,
        icon: Wallet,
        tone: 'text-navy-700 bg-navy-50',
      },
      {
        label: 'Maintenance Collected',
        value: formatCurrency(maintenance?.totalCollected),
        hint: 'Actual recorded payments',
        icon: CheckCircle2,
        tone: 'text-emerald-700 bg-emerald-50',
      },
      {
        label: 'Outstanding Maintenance',
        value: formatCurrency(maintenance?.totalOutstanding),
        hint: `${maintenance?.partiallyPaidFamilies || 0} partial dues`,
        icon: AlertTriangle,
        tone: 'text-amber-700 bg-amber-50',
      },
      {
        label: 'Total Recorded Expenses',
        value: formatCurrency(expenses?.totalRecordedExpenses),
        hint: `${expenses?.recordedExpenseCount || 0} paid expense(s)`,
        icon: Receipt,
        tone: 'text-rose-700 bg-rose-50',
      },
      {
        label: 'Approved Expense Requests',
        value: formatCurrency(expenses?.totalApprovedRequests),
        hint: 'Includes approved & paid',
        icon: FileCheck2,
        tone: 'text-indigo-700 bg-indigo-50',
      },
      {
        label: 'Remaining Annual Budget',
        value: formatCurrency(budget?.remainingBudget),
        hint: `Allocated: ${formatCurrency(budget?.annualAllocation)}`,
        icon: PiggyBank,
        tone: 'text-sky-700 bg-sky-50',
      },
      {
        label: 'Budget Utilization',
        value: `${Number(budget?.utilizationPercentage || 0).toFixed(2)}%`,
        hint: 'Recorded vs annual budget',
        icon: Percent,
        tone: 'text-slate-700 bg-slate-100',
      },
    ];
  }, [overview]);

  const hasMonthlyData = useMemo(
    () => monthlyReport.some((m) => m.maintenanceCollected > 0 || m.recordedExpenses > 0),
    [monthlyReport]
  );

  const categoryChartData = useMemo(() => {
    const categories = expenseAnalytics?.byCategory || [];
    const total = Number(expenseAnalytics?.totalRecordedExpenses || 0);
    return categories.map((cat, idx) => ({
      name: cat.categoryName,
      value: Number(cat.totalAmount || 0),
      percentage: total > 0 ? ((Number(cat.totalAmount || 0) / total) * 100).toFixed(1) : '0.0',
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [expenseAnalytics]);

  const fyLabel = selectedFy === 'ALL' ? 'All Financial Years' : `FY ${selectedFy} (Apr–Mar)`;

  return (
    <PageContainer
      title="Financial Dashboard"
      description={`Live society financial overview — ${fyLabel}`}
      actions={
        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Select Financial Year"
              value={selectedFy}
              onChange={(e) => setSelectedFy(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-navy-700"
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
            onClick={() => {
              loadDashboardData(selectedFy);
              loadTransactions(txPage);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      }
    >
      {error && (
        <ErrorMessage
          title="Unable to load dashboard"
          message={error}
          onRetry={() => loadDashboardData(selectedFy)}
        />
      )}

      {loading ? (
        <Card>
          <LoadingSpinner label={`Loading financial metrics for ${fyLabel}...`} />
        </Card>
      ) : (
        overview && (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {kpiCards.map(({ label, value, hint, icon: Icon, tone }) => (
                <Card key={label}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">{label}</p>
                      <p className="text-xl font-bold text-slate-900 mt-1.5 truncate">{value}</p>
                      <p className="text-[11px] text-slate-400 mt-1 truncate">{hint}</p>
                    </div>
                    <div className={`p-2.5 rounded-lg shrink-0 ${tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card
                title="Monthly Income vs Expenses"
                subtitle={`April–March cash flow (${fyLabel})`}
                className="lg:col-span-2"
              >
                {!hasMonthlyData ? (
                  <EmptyState
                    title="No monthly cash-flow records"
                    description={`No maintenance payments or recorded expenses found for ${fyLabel}.`}
                  />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={monthlyReport}
                        margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="monthName"
                          tickFormatter={(v) => v.slice(0, 3)}
                          tick={{ fontSize: 12, fill: '#64748b' }}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: '#64748b' }}
                          tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
                        />
                        <Tooltip
                          formatter={(value) => formatCurrency(value)}
                          contentStyle={{
                            borderRadius: '0.5rem',
                            borderColor: '#e2e8f0',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar
                          dataKey="maintenanceCollected"
                          name="Maintenance Collected"
                          fill="#163056"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="recordedExpenses"
                          name="Recorded Expenses"
                          fill="#60a5fa"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card
                title="Expense by Category"
                subtitle={`Highest: ${expenseAnalytics?.highestExpenseCategory || 'None'}`}
              >
                {categoryChartData.length === 0 ? (
                  <EmptyState
                    title="No recorded expenses"
                    description={`No expenses recorded for ${fyLabel}.`}
                  />
                ) : (
                  <div className="h-72 w-full flex flex-col">
                    <div className="flex-1 min-h-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={76}
                            paddingAngle={2}
                          >
                            {categoryChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value, name, props) => [
                              `${formatCurrency(value)} (${props?.payload?.percentage || 0}%)`,
                              name,
                            ]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-slate-100 max-h-24 overflow-y-auto">
                      {categoryChartData.map((cat) => (
                        <div
                          key={cat.name}
                          className="flex items-center justify-between gap-2 text-xs text-slate-600"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate">{cat.name}</span>
                          </div>
                          <span className="font-medium text-slate-800 shrink-0">
                            {formatCurrency(cat.value)} ({cat.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Maintenance & Budget Analytics Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Maintenance Analytics */}
              <Card
                title="Maintenance Analytics"
                subtitle={`Dues & collection status (${fyLabel})`}
              >
                {maintenanceAnalytics ? (
                  <div className="space-y-5">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                        <p className="text-[11px] text-slate-500">Generated</p>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">
                          {formatCurrency(maintenanceAnalytics.totalGeneratedDues)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-emerald-50/60 p-3 border border-emerald-100">
                        <p className="text-[11px] text-emerald-700">Collected</p>
                        <p className="text-sm font-bold text-emerald-800 mt-0.5">
                          {formatCurrency(maintenanceAnalytics.totalCollectedPayments)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-amber-50/60 p-3 border border-amber-100">
                        <p className="text-[11px] text-amber-700">Outstanding</p>
                        <p className="text-sm font-bold text-amber-800 mt-0.5">
                          {formatCurrency(maintenanceAnalytics.totalOutstanding)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-center">
                        <p className="text-base font-bold text-emerald-800">
                          {maintenanceAnalytics.statusCounts?.paid || 0}
                        </p>
                        <p className="text-[11px] font-medium text-emerald-700">Paid</p>
                      </div>
                      <div className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-2 text-center">
                        <p className="text-base font-bold text-sky-800">
                          {maintenanceAnalytics.statusCounts?.partial || 0}
                        </p>
                        <p className="text-[11px] font-medium text-sky-700">Partial</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
                        <p className="text-base font-bold text-slate-800">
                          {maintenanceAnalytics.statusCounts?.pending || 0}
                        </p>
                        <p className="text-[11px] font-medium text-slate-600">Pending</p>
                      </div>
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-center">
                        <p className="text-base font-bold text-rose-800">
                          {maintenanceAnalytics.statusCounts?.overdue || 0}
                        </p>
                        <p className="text-[11px] font-medium text-rose-700">Overdue</p>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Late-Paying Families (₹100 Late Fee)</span>
                      </h3>
                      {(maintenanceAnalytics.frequentlyLateFamilies || []).length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                          No late payments recorded for this period.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="py-2 pr-3 font-semibold">Flat</th>
                                <th className="py-2 pr-3 font-semibold">Family Head</th>
                                <th className="py-2 pr-3 font-semibold text-right">Late Count</th>
                                <th className="py-2 font-semibold text-right">Late Fees</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {maintenanceAnalytics.frequentlyLateFamilies.map((fam) => (
                                <tr key={fam.familyId}>
                                  <td className="py-2 pr-3 font-medium text-slate-700">
                                    {fam.wing}-{fam.flatNumber}
                                  </td>
                                  <td className="py-2 pr-3 text-slate-800">{fam.headName}</td>
                                  <td className="py-2 pr-3 text-right text-slate-600">
                                    {fam.latePaymentCount}
                                  </td>
                                  <td className="py-2 text-right font-semibold text-amber-700">
                                    {formatCurrency(fam.totalLateFeesPaid)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <EmptyState title="No maintenance analytics" />
                )}
              </Card>

              {/* Budget Analytics */}
              <Card
                title="Budget Analytics"
                subtitle={`Annual & category-wise utilization (${fyLabel})`}
              >
                {budgetAnalytics ? (
                  <div className="space-y-4">
                    {(budgetAnalytics.exceedingCategories || []).length > 0 && (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        <strong>Budget Exceeded:</strong>{' '}
                        {budgetAnalytics.exceedingCategories.map((c) => c.categoryName).join(', ')}
                      </div>
                    )}

                    {(budgetAnalytics.annualBudgets || []).length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Annual Society Budget
                        </p>
                        {budgetAnalytics.annualBudgets.map((b) => (
                          <div
                            key={b.id}
                            className="rounded-lg border border-navy-100 bg-navy-50/50 p-3 flex items-center justify-between text-xs"
                          >
                            <div>
                              <p className="font-semibold text-navy-900">
                                {b.categoryName} ({b.financialYear})
                              </p>
                              <p className="text-slate-500 mt-0.5">
                                Spent: {formatCurrency(b.actualRecordedExpenses)} • Remaining:{' '}
                                {formatCurrency(b.remainingBudget)}
                              </p>
                            </div>
                            <span className="font-bold text-navy-800">
                              {b.utilizationPercentage}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        Category-Wise Budgets
                      </p>
                      {(budgetAnalytics.categoryBudgets || []).length === 0 ? (
                        <EmptyState
                          title="No category budgets"
                          description={`No category-wise budgets configured for ${fyLabel}.`}
                        />
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="py-2 pr-3 font-semibold">Category</th>
                                <th className="py-2 pr-3 font-semibold text-right">Allocated</th>
                                <th className="py-2 pr-3 font-semibold text-right">Spent</th>
                                <th className="py-2 pr-3 font-semibold text-right">Remaining</th>
                                <th className="py-2 font-semibold text-right">Used</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {budgetAnalytics.categoryBudgets.map((b) => (
                                <tr key={b.id}>
                                  <td className="py-2 pr-3 font-medium text-slate-800">
                                    {b.categoryName}
                                  </td>
                                  <td className="py-2 pr-3 text-right text-slate-600">
                                    {formatCurrency(b.allocatedAmount)}
                                  </td>
                                  <td className="py-2 pr-3 text-right text-slate-800 font-medium">
                                    {formatCurrency(b.actualRecordedExpenses)}
                                  </td>
                                  <td className="py-2 pr-3 text-right text-slate-600">
                                    {formatCurrency(b.remainingBudget)}
                                  </td>
                                  <td className="py-2 text-right font-semibold text-navy-800">
                                    {b.utilizationPercentage}%
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <EmptyState title="No budget data" />
                )}
              </Card>
            </div>
          </>
        )
      )}

      {/* Recent Transactions */}
      <Card
        title="Recent Financial Transactions"
        subtitle="Latest recorded maintenance payments and society expenses"
        action={
          <span className="text-xs text-slate-500">
            Total: {txData.pagination?.total || 0}
          </span>
        }
      >
        {txError && (
          <ErrorMessage
            title="Unable to load transactions"
            message={txError}
            onRetry={() => loadTransactions(txPage)}
          />
        )}

        {txLoading ? (
          <LoadingSpinner label="Loading recent transactions..." />
        ) : txData.transactions.length === 0 ? (
          <EmptyState
            title="No transactions recorded"
            description="Maintenance payments and paid expenses will appear here."
          />
        ) : (
          <>
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="min-w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4">Description</th>
                    <th className="py-3 pr-4">Mode / Ref</th>
                    <th className="py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {txData.transactions.map((tx) => {
                    const isIncome = tx.transactionType === 'MAINTENANCE_PAYMENT';
                    return (
                      <tr key={`${tx.transactionType}-${tx.sourceId}`} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                          {formatShortDate(tx.transactionDate)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              isIncome
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {isIncome ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                            {isIncome ? 'INCOME' : 'EXPENSE'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-800 whitespace-nowrap">
                          {tx.description}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {tx.paymentMode}
                          {tx.reference ? ` • ${tx.reference}` : ''}
                        </td>
                        <td
                          className={`py-3 text-right font-semibold whitespace-nowrap ${
                            isIncome ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {txData.pagination.page} of {txData.pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={txPage <= 1}
                  onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={txPage >= txData.pagination.totalPages}
                  onClick={() => setTxPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </Card>
    </PageContainer>
  );
}
