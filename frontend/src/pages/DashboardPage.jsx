import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { PageContainer } from '../components/common/PageContainer';
import { AIInsightsPanel } from '../components/dashboard/AIInsightsPanel';
import { DashboardFilters } from '../components/dashboard/DashboardFilters';
import { ExpenseCategoryChart } from '../components/dashboard/ExpenseCategoryChart';
import { FinancialKPICards } from '../components/dashboard/FinancialKPICards';
import { IncomeExpenseChart } from '../components/dashboard/IncomeExpenseChart';
import { MaintenanceCollectionChart } from '../components/dashboard/MaintenanceCollectionChart';
import { MonthlyTrendChart } from '../components/dashboard/MonthlyTrendChart';
import { RecentTransactions } from '../components/dashboard/RecentTransactions';
import { useAuth } from '../hooks/useAuth';
import {
  fetchBudgetAnalytics,
  fetchDashboardOverview,
  fetchExpenseAnalytics,
  fetchMaintenanceAnalytics,
  fetchMonthlyReport,
  fetchRecentTransactions,
} from '../services/dashboardService';
import {
  fetchBudgetRisk,
  fetchExpenseAnomalies,
  fetchFinancialSummary,
  fetchMaintenanceForecast,
} from '../services/intelligenceService';
import { fetchLatestPrediction } from '../services/predictionService';
import { getCurrentFinancialYear, getFinancialYearOptions } from '../utils/financialYear';

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function getPresetDates(preset) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-indexed
  const currentFy = getCurrentFinancialYear(now);
  const [fyStart] = currentFy.split('-').map(Number);

  switch (preset) {
    case 'CURRENT_FY':
      return { financialYear: currentFy, startDate: '', endDate: '' };
    case 'PREV_FY':
      return { financialYear: `${fyStart - 1}-${fyStart}`, startDate: '', endDate: '' };
    case 'THIS_MONTH':
      return {
        financialYear: 'ALL',
        startDate: formatIsoDate(new Date(Date.UTC(y, m, 1))),
        endDate: formatIsoDate(new Date(Date.UTC(y, m + 1, 0))),
      };
    case 'LAST_MONTH':
      return {
        financialYear: 'ALL',
        startDate: formatIsoDate(new Date(Date.UTC(y, m - 1, 1))),
        endDate: formatIsoDate(new Date(Date.UTC(y, m, 0))),
      };
    case 'LAST_3_MONTHS':
      return {
        financialYear: 'ALL',
        startDate: formatIsoDate(new Date(Date.UTC(y, m - 2, 1))),
        endDate: formatIsoDate(new Date(Date.UTC(y, m + 1, 0))),
      };
    case 'LAST_6_MONTHS':
      return {
        financialYear: 'ALL',
        startDate: formatIsoDate(new Date(Date.UTC(y, m - 5, 1))),
        endDate: formatIsoDate(new Date(Date.UTC(y, m + 1, 0))),
      };
    case 'ALL_TIME':
      return { financialYear: 'ALL', startDate: '', endDate: '' };
    default:
      return { financialYear: 'ALL', startDate: '', endDate: '' };
  }
}

function createInitialFilters() {
  return {
    preset: 'CURRENT_FY',
    financialYear: getCurrentFinancialYear(),
    startDate: '',
    endDate: '',
    categoryId: '',
    wing: '',
    paymentStatus: '',
  };
}

export function DashboardPage() {
  const { role } = useAuth();
  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);

  const [filters, setFilters] = useState(createInitialFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState([]);
  const [expenseAnalytics, setExpenseAnalytics] = useState(null);
  const [maintenanceAnalytics, setMaintenanceAnalytics] = useState(null);
  const [budgetAnalytics, setBudgetAnalytics] = useState(null);

  const [aiLoading, setAiLoading] = useState(true);
  const [aiError, setAiError] = useState('');
  const [aiData, setAiData] = useState({
    latestPrediction: null,
    budgetRisk: null,
    intelligenceSummary: null,
    anomalies: null,
    maintenanceForecast: null,
  });

  const [txPage, setTxPage] = useState(1);
  const [txType, setTxType] = useState('ALL');
  const [txLoading, setTxLoading] = useState(true);
  const [txError, setTxError] = useState('');
  const [txData, setTxData] = useState({
    transactions: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });

  const periodLabel = useMemo(() => {
    if (filters.startDate && filters.endDate) {
      return `${filters.startDate} to ${filters.endDate}`;
    }
    if (filters.financialYear && filters.financialYear !== 'ALL') {
      return `FY ${filters.financialYear}`;
    }
    return 'All Time';
  }, [filters.financialYear, filters.startDate, filters.endDate]);

  const roleSubtitle = useMemo(() => {
    if (role === 'ADMIN') {
      return 'Society-wide income, expenses, maintenance collections, approvals, and AI insights';
    }
    if (role === 'TREASURER') {
      return 'Treasury overview: maintenance collections, approved expenses, budgets, and AI insights';
    }
    return 'Committee oversight: approved financial summaries, maintenance collections, and trends';
  }, [role]);

  const loadDashboardData = useCallback(async (activeFilters, signal) => {
    if (activeFilters.startDate && activeFilters.endDate && activeFilters.startDate > activeFilters.endDate) {
      setError('Start date cannot be after end date.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [ovRes, mrRes, expRes, maintRes, budRes] = await Promise.all([
        fetchDashboardOverview(activeFilters, signal),
        fetchMonthlyReport(activeFilters, signal),
        fetchExpenseAnalytics(activeFilters, signal),
        fetchMaintenanceAnalytics(activeFilters, signal),
        fetchBudgetAnalytics(activeFilters.financialYear === 'ALL' ? '' : activeFilters.financialYear, signal),
      ]);

      setOverview(ovRes?.data || null);
      setMonthlyReport(mrRes?.data?.months || []);
      setExpenseAnalytics(expRes?.data || null);
      setMaintenanceAnalytics(maintRes?.data || null);
      setBudgetAnalytics(budRes?.data || null);
    } catch (err) {
      if (err?.status === 0 && err?.message === 'canceled') return;
      setError(err?.message || 'Failed to load dashboard financial data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAiInsights = useCallback(async (financialYear) => {
    setAiLoading(true);
    setAiError('');
    const fyArg = financialYear && financialYear !== 'ALL' ? financialYear : getCurrentFinancialYear();
    try {
      const results = await Promise.allSettled([
        fetchLatestPrediction(),
        fetchBudgetRisk(fyArg),
        fetchFinancialSummary(fyArg),
        fetchExpenseAnomalies(fyArg),
        fetchMaintenanceForecast(fyArg),
      ]);

      const [predRes, riskRes, sumRes, anomRes, maintFcRes] = results;
      setAiData({
        latestPrediction: predRes.status === 'fulfilled' ? predRes.value?.data : null,
        budgetRisk: riskRes.status === 'fulfilled' ? riskRes.value?.data : null,
        intelligenceSummary: sumRes.status === 'fulfilled' ? sumRes.value?.data : null,
        anomalies: anomRes.status === 'fulfilled' ? anomRes.value?.data : null,
        maintenanceForecast: maintFcRes.status === 'fulfilled' ? maintFcRes.value?.data : null,
      });

      if (results.every((r) => r.status === 'rejected')) {
        setAiError('AI & intelligence insights are temporarily unavailable.');
      }
    } catch {
      setAiError('AI & intelligence insights are temporarily unavailable.');
    } finally {
      setAiLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async (page, type, activeFilters, signal) => {
    if (activeFilters.startDate && activeFilters.endDate && activeFilters.startDate > activeFilters.endDate) {
      return;
    }

    setTxLoading(true);
    setTxError('');
    try {
      const res = await fetchRecentTransactions(page, 5, { ...activeFilters, type }, signal);
      setTxData({
        transactions: res?.data?.transactions || [],
        pagination: res?.data?.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      if (err?.status === 0 && err?.message === 'canceled') return;
      setTxError(err?.message || 'Failed to load recent transactions.');
    } finally {
      setTxLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        loadDashboardData(filters, controller.signal);
      }
    });
    return () => controller.abort();
  }, [filters, loadDashboardData]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAiInsights(filters.financialYear);
    });
    return () => {
      active = false;
    };
  }, [filters.financialYear, loadAiInsights]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        loadTransactions(txPage, txType, filters, controller.signal);
      }
    });
    return () => controller.abort();
  }, [txPage, txType, filters, loadTransactions]);

  const handlePresetChange = (preset) => {
    if (preset === 'CUSTOM') {
      setFilters((prev) => ({ ...prev, preset: 'CUSTOM', financialYear: 'ALL' }));
    } else {
      const range = getPresetDates(preset);
      setFilters((prev) => ({ ...prev, preset, ...range }));
    }
    setTxPage(1);
  };

  const handleFieldChange = (field, value) => {
    setFilters((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'financialYear') {
        next.startDate = '';
        next.endDate = '';
        next.preset = value === 'ALL' ? 'ALL_TIME' : 'CURRENT_FY';
      }
      return next;
    });
    setTxPage(1);
  };

  const handleReset = () => {
    setFilters(createInitialFilters());
    setTxType('ALL');
    setTxPage(1);
  };

  const handleRefresh = () => {
    loadDashboardData(filters);
    loadAiInsights(filters.financialYear);
    loadTransactions(txPage, txType, filters);
  };

  return (
    <PageContainer
      title="Financial Analytics Dashboard"
      description={`${roleSubtitle} • ${periodLabel}`}
      actions={
        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
      <div className="space-y-6">
        <DashboardFilters
          filters={filters}
          fyOptions={fyOptions}
          filterOptions={overview?.filterOptions}
          onPresetChange={handlePresetChange}
          onFieldChange={handleFieldChange}
          onReset={handleReset}
        />

        {error && <ErrorMessage message={error} onRetry={handleRefresh} />}

        <FinancialKPICards overview={overview} periodLabel={periodLabel} loading={loading} />

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <IncomeExpenseChart monthlyReport={monthlyReport} />
          <MonthlyTrendChart monthlyReport={monthlyReport} />
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <ExpenseCategoryChart expenseAnalytics={expenseAnalytics} />
          <MaintenanceCollectionChart
            monthlyReport={monthlyReport}
            maintenanceAnalytics={maintenanceAnalytics}
            overview={overview}
          />
        </div>

        {/* Budget Utilization Summary Strip */}
        {budgetAnalytics && (
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong className="text-slate-900">Society Overview:</strong>{' '}
              {overview?.society?.occupiedFlats || 0} occupied / {overview?.society?.totalFlats || 0} total flats •{' '}
              {overview?.society?.activeFamilies || 0} active families
            </span>
            <span>
              <strong className="text-slate-900">Budget Utilization:</strong>{' '}
              {Number(overview?.budget?.utilizationPercentage || 0).toFixed(1)}% of{' '}
              {overview?.budget?.annualAllocation ? `₹${Number(overview.budget.annualAllocation).toLocaleString('en-IN')}` : '₹0.00'} annual allocation
            </span>
          </div>
        )}

        {/* AI Insights Panel */}
        <AIInsightsPanel
          latestPrediction={aiData.latestPrediction}
          budgetRisk={aiData.budgetRisk}
          intelligenceSummary={aiData.intelligenceSummary}
          anomalies={aiData.anomalies}
          maintenanceForecast={aiData.maintenanceForecast}
          loading={aiLoading}
          error={aiError}
        />

        {/* Recent Transactions */}
        <RecentTransactions
          txData={txData}
          txLoading={txLoading}
          txError={txError}
          txType={txType}
          onTxTypeChange={(val) => {
            setTxType(val);
            setTxPage(1);
          }}
          onPageChange={setTxPage}
        />
      </div>
    </PageContainer>
  );
}
