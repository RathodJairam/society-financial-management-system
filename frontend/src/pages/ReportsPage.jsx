import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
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
import { ExportStatementsPanel } from '../components/reports/ExportStatementsPanel';
import { Card } from '../components/ui/Card';
import {
  fetchBudgetAnalytics,
  fetchDashboardOverview,
  fetchExpenseAnalytics,
  fetchMaintenanceAnalytics,
  fetchMonthlyReport,
  fetchRecentTransactions,
} from '../services/dashboardService';
import { fetchYearlyComparison } from '../services/reportService';
import { downloadCsv } from '../utils/exportCsv';
import {
  formatShortDate,
  getCurrentFinancialYear,
  getFinancialYearOptions,
} from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';

const CATEGORY_COLORS = [
  '#163056',
  '#255594',
  '#3b82f6',
  '#0ea5e9',
  '#64748b',
  '#94a3b8',
];

export function ReportsPage() {
  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());
  const [activeTab, setActiveTab] = useState('overview');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState([]);
  const [expenseAnalytics, setExpenseAnalytics] = useState(null);
  const [maintenanceAnalytics, setMaintenanceAnalytics] = useState(null);
  const [budgetAnalytics, setBudgetAnalytics] = useState(null);
  const [yearlyData, setYearlyData] = useState([]);

  const [txPage, setTxPage] = useState(1);
  const [txLoading, setTxLoading] = useState(true);
  const [txError, setTxError] = useState('');
  const [txData, setTxData] = useState({
    transactions: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });

  const loadReports = useCallback(async (fy) => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, mrRes, expRes, maintRes, budRes, yoyRes] = await Promise.all([
        fetchDashboardOverview(fy),
        fetchMonthlyReport(fy),
        fetchExpenseAnalytics(fy),
        fetchMaintenanceAnalytics(fy),
        fetchBudgetAnalytics(fy),
        fetchYearlyComparison({ limit: 6 }),
      ]);

      setOverview(ovRes?.data || null);
      setMonthlyReport(mrRes?.data?.months || []);
      setExpenseAnalytics(expRes?.data || null);
      setMaintenanceAnalytics(maintRes?.data || null);
      setBudgetAnalytics(budRes?.data || null);
      setYearlyData(yoyRes?.data?.comparison || []);
    } catch (err) {
      setError(err?.message || 'Unable to load financial reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async (page) => {
    setTxLoading(true);
    setTxError('');
    try {
      const res = await fetchRecentTransactions(page, 10);
      setTxData({
        transactions: res?.data?.transactions || [],
        pagination: res?.data?.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setTxError(err?.message || 'Unable to load recent transactions.');
    } finally {
      setTxLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadReports(selectedFy);
    });
    return () => {
      active = false;
    };
  }, [selectedFy, loadReports]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadTransactions(txPage);
    });
    return () => {
      active = false;
    };
  }, [txPage, loadTransactions]);

  const fyLabel = selectedFy === 'ALL' ? 'All Financial Years' : `FY ${selectedFy} (Apr–Mar)`;

  const categoryChartData = useMemo(() => {
    const categories = expenseAnalytics?.byCategory || [];
    const total = Number(expenseAnalytics?.totalRecordedExpenses || 0);
    return categories.map((cat, idx) => ({
      categoryId: cat.categoryId,
      name: cat.categoryName,
      expenseCount: cat.expenseCount,
      value: Number(cat.totalAmount || 0),
      percentage: total > 0 ? ((Number(cat.totalAmount || 0) / total) * 100).toFixed(1) : '0.0',
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [expenseAnalytics]);

  const hasMonthlyData = useMemo(
    () => monthlyReport.some((m) => m.maintenanceCollected > 0 || m.recordedExpenses > 0),
    [monthlyReport]
  );

  function handleExportCsv() {
    const safeFy = selectedFy === 'ALL' ? 'all_years' : selectedFy;
    if (activeTab === 'monthly') {
      downloadCsv(
        `monthly_report_${safeFy}.csv`,
        [
          { label: 'Month', accessor: 'monthName' },
          { label: 'Maintenance Collected (INR)', accessor: 'maintenanceCollected' },
          { label: 'Recorded Expenses (INR)', accessor: 'recordedExpenses' },
          { label: 'Net Balance (INR)', accessor: 'netBalance' },
        ],
        monthlyReport
      );
      return;
    }
    if (activeTab === 'expenses') {
      downloadCsv(
        `expense_categories_${safeFy}.csv`,
        [
          { label: 'Category', accessor: 'name' },
          { label: 'Expense Count', accessor: 'expenseCount' },
          { label: 'Total Amount (INR)', accessor: 'value' },
          { label: 'Share (%)', accessor: 'percentage' },
        ],
        categoryChartData
      );
      return;
    }
    if (activeTab === 'budgets') {
      downloadCsv(
        `budget_analytics_${safeFy}.csv`,
        [
          { label: 'Financial Year', accessor: 'financialYear' },
          { label: 'Category', accessor: 'categoryName' },
          { label: 'Allocated (INR)', accessor: 'allocatedAmount' },
          { label: 'Actual Spent (INR)', accessor: 'actualRecordedExpenses' },
          { label: 'Remaining (INR)', accessor: 'remainingBudget' },
          { label: 'Utilization (%)', accessor: 'utilizationPercentage' },
        ],
        [...(budgetAnalytics?.annualBudgets || []), ...(budgetAnalytics?.categoryBudgets || [])]
      );
      return;
    }
    if (activeTab === 'yearly') {
      downloadCsv(
        'yearly_comparison_6yr.csv',
        [
          { label: 'Financial Year', accessor: 'financialYear' },
          { label: 'Maintenance Collected (INR)', accessor: 'totalMaintenanceCollected' },
          { label: 'Recorded Expenses (INR)', accessor: 'totalRecordedExpenses' },
          { label: 'Net Balance (INR)', accessor: 'netBalance' },
          { label: 'Expense Growth (%)', accessor: (r) => (r.expenseGrowthPercent ?? 'N/A') },
          { label: 'Maintenance Growth (%)', accessor: (r) => (r.maintenanceGrowthPercent ?? 'N/A') },
        ],
        yearlyData
      );
      return;
    }
    if (activeTab === 'transactions') {
      downloadCsv(
        `recent_transactions_page_${txData.pagination.page}.csv`,
        [
          { label: 'Date', accessor: (r) => formatShortDate(r.transactionDate) },
          { label: 'Type', accessor: 'transactionType' },
          { label: 'Description', accessor: 'description' },
          { label: 'Payment Mode', accessor: 'paymentMode' },
          { label: 'Reference', accessor: (r) => r.reference || '' },
          { label: 'Amount (INR)', accessor: 'amount' },
        ],
        txData.transactions
      );
      return;
    }
    if (overview) {
      downloadCsv(
        `financial_overview_${safeFy}.csv`,
        [
          { label: 'Metric', accessor: 'metric' },
          { label: 'Value', accessor: 'value' },
        ],
        [
          { metric: 'Maintenance Generated', value: overview.maintenance.totalGenerated },
          { metric: 'Maintenance Collected', value: overview.maintenance.totalCollected },
          { metric: 'Outstanding Maintenance', value: overview.maintenance.totalOutstanding },
          { metric: 'Total Recorded Expenses', value: overview.expenses.totalRecordedExpenses },
          { metric: 'Approved Expense Requests', value: overview.expenses.totalApprovedRequests },
          { metric: 'Annual Budget Allocation', value: overview.budget.annualAllocation },
          { metric: 'Remaining Annual Budget', value: overview.budget.remainingBudget },
          { metric: 'Budget Utilization (%)', value: overview.budget.utilizationPercentage },
        ]
      );
    }
  }

  return (
    <PageContainer
      title="Financial Reports & Analytics"
      description={`Audit-ready society financial statements and 6-year trends — ${fyLabel}`}
      actions={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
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
            onClick={() => {
              loadReports(selectedFy);
              loadTransactions(txPage);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-200 bg-navy-50 px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-100"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      }
    >
      <ExportStatementsPanel selectedFy={selectedFy} />

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto print:hidden">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'monthly', label: 'Monthly Report' },
          { key: 'expenses', label: 'Expense Analytics' },
          { key: 'maintenance', label: 'Maintenance Analytics' },
          { key: 'budgets', label: 'Budget Analytics' },
          { key: 'yearly', label: '6-Year Comparison' },
          { key: 'transactions', label: 'Recent Transactions' },
        ].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap ${
              activeTab === key
                ? 'border-navy-900 text-navy-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <ErrorMessage
          title="Unable to load reports"
          message={error}
          onRetry={() => loadReports(selectedFy)}
        />
      )}

      {activeTab !== 'transactions' && loading ? (
        <Card>
          <LoadingSpinner label={`Loading report data for ${fyLabel}...`} />
        </Card>
      ) : (
        <>
          {/* A. OVERVIEW */}
          {activeTab === 'overview' && overview && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <p className="text-xs font-medium text-slate-500">Maintenance Generated</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {formatCurrency(overview.maintenance.totalGenerated)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Maintenance Collected</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">
                  {formatCurrency(overview.maintenance.totalCollected)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Outstanding Maintenance</p>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {formatCurrency(overview.maintenance.totalOutstanding)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Total Recorded Expenses</p>
                <p className="text-xl font-bold text-rose-700 mt-1">
                  {formatCurrency(overview.expenses.totalRecordedExpenses)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Approved Expense Requests</p>
                <p className="text-xl font-bold text-sky-700 mt-1">
                  {formatCurrency(overview.expenses.totalApprovedRequests)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Annual Budget Allocation</p>
                <p className="text-xl font-bold text-navy-900 mt-1">
                  {formatCurrency(overview.budget.annualAllocation)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Remaining Annual Budget</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">
                  {formatCurrency(overview.budget.remainingBudget)}
                </p>
              </Card>
              <Card>
                <p className="text-xs font-medium text-slate-500">Budget Utilization</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {Number(overview.budget.utilizationPercentage || 0).toFixed(2)}%
                </p>
              </Card>
            </div>
          )}

          {/* B. MONTHLY REPORT */}
          {activeTab === 'monthly' && (
            <div className="space-y-6">
              <Card
                title={`Monthly Financial Report — ${fyLabel}`}
                subtitle="Net Balance = Maintenance Collected (actual payments) − Recorded Expenses (actual paid expenses)"
              >
                {!hasMonthlyData ? (
                  <EmptyState
                    title="No monthly transactions"
                    description={`No maintenance payments or recorded expenses found for ${fyLabel}.`}
                  />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyReport} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                        <Tooltip formatter={(value) => formatCurrency(value)} />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="maintenanceCollected" name="Maintenance Collected" fill="#163056" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="recordedExpenses" name="Recorded Expenses" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card title="April–March Breakdown Table">
                <div className="overflow-x-auto -mx-5 px-5">
                  <table className="min-w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pr-4">Month</th>
                        <th className="py-3 pr-4 text-right">Maintenance Collected</th>
                        <th className="py-3 pr-4 text-right">Recorded Expenses</th>
                        <th className="py-3 text-right">Net Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {monthlyReport.map((m) => (
                        <tr key={m.month}>
                          <td className="py-2.5 pr-4 font-medium text-slate-800">{m.monthName}</td>
                          <td className="py-2.5 pr-4 text-right text-emerald-700">
                            {formatCurrency(m.maintenanceCollected)}
                          </td>
                          <td className="py-2.5 pr-4 text-right text-slate-800">
                            {formatCurrency(m.recordedExpenses)}
                          </td>
                          <td
                            className={`py-2.5 text-right font-semibold ${
                              m.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatCurrency(m.netBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* C. EXPENSE ANALYTICS */}
          {activeTab === 'expenses' && expenseAnalytics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card
                title="Expense Distribution by Category"
                subtitle={`Total Recorded: ${formatCurrency(expenseAnalytics.totalRecordedExpenses)} • Highest: ${expenseAnalytics.highestExpenseCategory || 'None'}`}
              >
                {categoryChartData.length === 0 ? (
                  <EmptyState title="No recorded expenses" description={`No data for ${fyLabel}.`} />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={82}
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
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card title="Category-Wise Totals">
                {categoryChartData.length === 0 ? (
                  <EmptyState title="No category expenses" />
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pr-4">Category</th>
                          <th className="py-2.5 pr-4 text-right">Count</th>
                          <th className="py-2.5 pr-4 text-right">Amount</th>
                          <th className="py-2.5 text-right">Share</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {categoryChartData.map((cat) => (
                          <tr key={cat.categoryId}>
                            <td className="py-2.5 pr-4 font-medium text-slate-800">{cat.name}</td>
                            <td className="py-2.5 pr-4 text-right text-xs text-slate-600">
                              {cat.expenseCount}
                            </td>
                            <td className="py-2.5 pr-4 text-right font-semibold text-slate-900">
                              {formatCurrency(cat.value)}
                            </td>
                            <td className="py-2.5 text-right text-xs text-slate-600">
                              {cat.percentage}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* D. MAINTENANCE ANALYTICS */}
          {activeTab === 'maintenance' && maintenanceAnalytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <p className="text-xs text-slate-500">Total Generated Dues</p>
                  <p className="text-lg font-bold mt-1">
                    {formatCurrency(maintenanceAnalytics.totalGeneratedDues)}
                  </p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-500">Total Collected</p>
                  <p className="text-lg font-bold text-emerald-700 mt-1">
                    {formatCurrency(maintenanceAnalytics.totalCollectedPayments)}
                  </p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-500">Total Outstanding</p>
                  <p className="text-lg font-bold text-amber-700 mt-1">
                    {formatCurrency(maintenanceAnalytics.totalOutstanding)}
                  </p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-500">Late Fees Billed</p>
                  <p className="text-lg font-bold text-rose-700 mt-1">
                    {formatCurrency(maintenanceAnalytics.totalLateFees)}
                  </p>
                </Card>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card>
                  <p className="text-xs text-emerald-700 font-medium">Paid Dues</p>
                  <p className="text-2xl font-bold mt-1">{maintenanceAnalytics.statusCounts?.paid || 0}</p>
                </Card>
                <Card>
                  <p className="text-xs text-sky-700 font-medium">Partially Paid</p>
                  <p className="text-2xl font-bold mt-1">{maintenanceAnalytics.statusCounts?.partial || 0}</p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-600 font-medium">Pending</p>
                  <p className="text-2xl font-bold mt-1">{maintenanceAnalytics.statusCounts?.pending || 0}</p>
                </Card>
                <Card>
                  <p className="text-xs text-rose-700 font-medium">Overdue</p>
                  <p className="text-2xl font-bold mt-1">{maintenanceAnalytics.statusCounts?.overdue || 0}</p>
                </Card>
              </div>

              <Card title="Frequently Late-Paying Families (₹100 Late Fee Policy)">
                {(maintenanceAnalytics.frequentlyLateFamilies || []).length === 0 ? (
                  <EmptyState title="No late payments recorded" />
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pr-4">Flat</th>
                          <th className="py-2.5 pr-4">Family Head</th>
                          <th className="py-2.5 pr-4 text-right">Late Payments</th>
                          <th className="py-2.5 text-right">Late Fees Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {maintenanceAnalytics.frequentlyLateFamilies.map((f) => (
                          <tr key={f.familyId}>
                            <td className="py-2.5 pr-4 font-semibold">
                              {f.wing}-{f.flatNumber}
                            </td>
                            <td className="py-2.5 pr-4">{f.headName}</td>
                            <td className="py-2.5 pr-4 text-right">{f.latePaymentCount}</td>
                            <td className="py-2.5 text-right font-semibold text-amber-700">
                              {formatCurrency(f.totalLateFeesPaid)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* E. BUDGET ANALYTICS */}
          {activeTab === 'budgets' && budgetAnalytics && (
            <div className="space-y-6">
              {(budgetAnalytics.exceedingCategories || []).length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    <strong>Exceeding Budget:</strong>{' '}
                    {budgetAnalytics.exceedingCategories.map((c) => c.categoryName).join(', ')}
                  </span>
                </div>
              )}

              <Card
                title="Annual Overall Budget (Tracked Separately)"
                subtitle="Not summed with category-wise budgets to prevent double-counting"
              >
                {(budgetAnalytics.annualBudgets || []).length === 0 ? (
                  <EmptyState title="No annual budget configured" description={`FY ${selectedFy}`} />
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pr-4">Financial Year</th>
                          <th className="py-2.5 pr-4 text-right">Allocated</th>
                          <th className="py-2.5 pr-4 text-right">Actual Spent</th>
                          <th className="py-2.5 pr-4 text-right">Remaining</th>
                          <th className="py-2.5 text-right">Utilization</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {budgetAnalytics.annualBudgets.map((b) => (
                          <tr key={b.id}>
                            <td className="py-2.5 pr-4 font-semibold">{b.financialYear}</td>
                            <td className="py-2.5 pr-4 text-right">{formatCurrency(b.allocatedAmount)}</td>
                            <td className="py-2.5 pr-4 text-right font-semibold">{formatCurrency(b.actualRecordedExpenses)}</td>
                            <td className="py-2.5 pr-4 text-right text-emerald-700">{formatCurrency(b.remainingBudget)}</td>
                            <td className="py-2.5 text-right font-bold">{b.utilizationPercentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card
                title="Category-Wise Budget Utilization"
                subtitle={`Total Category Allocated: ${formatCurrency(budgetAnalytics.categoryTotals?.allocatedAmount)} • Spent: ${formatCurrency(budgetAnalytics.categoryTotals?.actualRecordedExpenses)}`}
              >
                {(budgetAnalytics.categoryBudgets || []).length === 0 ? (
                  <EmptyState title="No category budgets configured" />
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pr-4">Category</th>
                          <th className="py-2.5 pr-4 text-right">Allocated</th>
                          <th className="py-2.5 pr-4 text-right">Actual Spent</th>
                          <th className="py-2.5 pr-4 text-right">Remaining</th>
                          <th className="py-2.5 text-right">Utilization</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {budgetAnalytics.categoryBudgets.map((b) => (
                          <tr key={b.id}>
                            <td className="py-2.5 pr-4 font-medium">{b.categoryName}</td>
                            <td className="py-2.5 pr-4 text-right">{formatCurrency(b.allocatedAmount)}</td>
                            <td className="py-2.5 pr-4 text-right font-semibold">{formatCurrency(b.actualRecordedExpenses)}</td>
                            <td className="py-2.5 pr-4 text-right text-emerald-700">{formatCurrency(b.remainingBudget)}</td>
                            <td className="py-2.5 text-right font-bold">{b.utilizationPercentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* F. 6-YEAR COMPARISON */}
          {activeTab === 'yearly' && (
            <div className="space-y-6">
              <Card
                title="Year-over-Year Financial Comparison (Up to 6 Financial Years)"
                subtitle="April–March convention. Growth shows 'N/A' when previous year value is zero (no invented values)."
              >
                {yearlyData.length === 0 ? (
                  <EmptyState title="No historical financial data available" />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={yearlyData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="financialYear" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis
                          tick={{ fontSize: 12, fill: '#64748b' }}
                          tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
                        />
                        <Tooltip formatter={(value) => formatCurrency(value)} />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Line type="monotone" dataKey="totalMaintenanceCollected" name="Maintenance Collected" stroke="#10b981" strokeWidth={2} />
                        <Line type="monotone" dataKey="totalRecordedExpenses" name="Recorded Expenses" stroke="#163056" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card title="6-Year Comparison Table">
                <div className="overflow-x-auto -mx-5 px-5">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 pr-4">Financial Year</th>
                        <th className="py-2.5 pr-4 text-right">Maint. Collected</th>
                        <th className="py-2.5 pr-4 text-right">Recorded Expenses</th>
                        <th className="py-2.5 pr-4 text-right">Net Balance</th>
                        <th className="py-2.5 pr-4 text-right">Expense YoY</th>
                        <th className="py-2.5 text-right">Maint. YoY</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {yearlyData.map((y) => (
                        <tr key={y.financialYear}>
                          <td className="py-2.5 pr-4 font-semibold">{y.financialYear}</td>
                          <td className="py-2.5 pr-4 text-right text-emerald-700">
                            {formatCurrency(y.totalMaintenanceCollected)}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-medium">
                            {formatCurrency(y.totalRecordedExpenses)}
                          </td>
                          <td
                            className={`py-2.5 pr-4 text-right font-semibold ${
                              y.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatCurrency(y.netBalance)}
                          </td>
                          <td className="py-2.5 pr-4 text-right text-xs">
                            {y.expenseGrowthPercent === null ? 'N/A' : `${y.expenseGrowthPercent}%`}
                          </td>
                          <td className="py-2.5 text-right text-xs">
                            {y.maintenanceGrowthPercent === null ? 'N/A' : `${y.maintenanceGrowthPercent}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </>
      )}

      {/* G. RECENT TRANSACTIONS (ALL YEARS) */}
      {activeTab === 'transactions' && (
        <Card
          title="Recent Transactions (All Financial Years)"
          subtitle="Backend returns the latest unified maintenance payments and recorded expenses across all years."
          action={<span className="text-xs text-slate-500">Total: {txData.pagination.total}</span>}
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
            <EmptyState title="No transactions found" />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4">Description</th>
                      <th className="py-3 pr-4">Mode / Ref</th>
                      <th className="py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {txData.transactions.map((tx) => {
                      const isIncome = tx.transactionType === 'MAINTENANCE_PAYMENT';
                      return (
                        <tr key={`${tx.transactionType}-${tx.sourceId}`}>
                          <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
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

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 print:hidden">
                <span>
                  Page {txData.pagination.page} of {txData.pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={txPage <= 1}
                    onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={txPage >= txData.pagination.totalPages}
                    onClick={() => setTxPage((p) => p + 1)}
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

      <p className="text-[11px] text-slate-400 print:mt-4">
        Note: CSV exports include only the currently loaded records displayed in the active report
        tab. No backend export endpoint is used.
      </p>
    </PageContainer>
  );
}
