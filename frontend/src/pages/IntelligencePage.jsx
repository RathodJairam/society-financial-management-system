import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
  fetchBudgetRisk,
  fetchExpenseAnomalies,
  fetchFinancialSummary,
  fetchFinancialTrends,
  fetchMaintenanceForecast,
} from '../services/intelligenceService';
import { getCurrentFinancialYear, getFinancialYearOptions } from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';

const RISK_STYLES = {
  ON_TRACK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WATCH: 'bg-amber-50 text-amber-700 border-amber-200',
  AT_RISK: 'bg-orange-50 text-orange-700 border-orange-200',
  EXCEEDED: 'bg-rose-50 text-rose-700 border-rose-200',
  INSUFFICIENT_DATA: 'bg-slate-100 text-slate-700 border-slate-200',
};

const SEVERITY_STYLES = {
  info: {
    border: 'border-blue-200 bg-blue-50/70',
    icon: Info,
    iconColor: 'text-blue-700',
  },
  warning: {
    border: 'border-amber-200 bg-amber-50/80',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  critical: {
    border: 'border-rose-200 bg-rose-50/80',
    icon: ShieldAlert,
    iconColor: 'text-rose-600',
  },
};

export function IntelligencePage() {
  const [selectedFy, setSelectedFy] = useState(getCurrentFinancialYear());
  const [budgetRisk, setBudgetRisk] = useState(null);
  const [trends, setTrends] = useState(null);
  const [summary, setSummary] = useState(null);
  const [anomaliesData, setAnomaliesData] = useState(null);
  const [anomalyError, setAnomalyError] = useState('');
  const [maintenanceForecast, setMaintenanceForecast] = useState(null);
  const [maintenanceError, setMaintenanceError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fyOptions = getFinancialYearOptions(6);

  const loadData = useCallback(async (fy) => {
    setLoading(true);
    setError('');
    setAnomalyError('');
    setMaintenanceError('');
    try {
      const [riskRes, trendRes, sumRes] = await Promise.all([
        fetchBudgetRisk(fy),
        fetchFinancialTrends(fy),
        fetchFinancialSummary(fy),
      ]);
      setBudgetRisk(riskRes?.data || null);
      setTrends(trendRes?.data || null);
      setSummary(sumRes?.data || null);

      const [anomOutcome, maintOutcome] = await Promise.allSettled([
        fetchExpenseAnomalies(fy),
        fetchMaintenanceForecast(fy),
      ]);
      if (anomOutcome.status === 'fulfilled') {
        setAnomaliesData(anomOutcome.value?.data || null);
      } else {
        setAnomaliesData(null);
        setAnomalyError(anomOutcome.reason?.message || 'Unable to run anomaly detection right now.');
      }
      if (maintOutcome.status === 'fulfilled') {
        setMaintenanceForecast(maintOutcome.value?.data || null);
      } else {
        setMaintenanceForecast(null);
        setMaintenanceError(maintOutcome.reason?.message || 'Unable to load maintenance forecast right now.');
      }
    } catch (err) {
      setError(err?.message || 'Failed to load financial intelligence.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData(selectedFy);
    });
    return () => {
      active = false;
    };
  }, [selectedFy, loadData]);

  const hasProjections = (budgetRisk?.categories || []).some((c) => c.projectedYearEnd !== null);
  const budgetChartData = (budgetRisk?.categories || []).map((c) => ({
    name: c.categoryName,
    allocated: c.allocatedAmount,
    spent: c.spentAmount,
    ...(c.projectedYearEnd !== null ? { projected: c.projectedYearEnd } : {}),
  }));

  const yearlyTrendData = (trends?.yearlyComparison || []).map((y) => ({
    fy: y.financialYear,
    total: y.totalAmount,
  }));

  return (
    <PageContainer
      title="Financial Intelligence"
      description="Explainable budget overrun risk, spending trends, and rule-based financial summaries from actual MySQL records."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Financial Year"
            value={selectedFy}
            onChange={(e) => setSelectedFy(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs"
          >
            {fyOptions.map((fy) => (
              <option key={fy} value={fy}>
                FY {fy}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => loadData(selectedFy)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      }
    >
      {error && <ErrorMessage message={error} onRetry={() => loadData(selectedFy)} />}

      {loading && !budgetRisk ? (
        <LoadingSpinner label="Analyzing budgets, expenses, and financial trends…" />
      ) : (
        <>
          {/* Budget Risk Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Overall Budget Status</span>
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
              </div>
              <div className="mt-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    RISK_STYLES[budgetRisk?.overall?.riskStatus] || RISK_STYLES.INSUFFICIENT_DATA
                  }`}
                >
                  {budgetRisk?.overall?.riskStatus || 'INSUFFICIENT_DATA'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Elapsed: {budgetRisk?.elapsedMonths ?? 0}m · Recorded: {budgetRisk?.recordedMonths ?? 0}m · Missing: {budgetRisk?.missingMonths ?? 0}m
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Approved vs Spent</span>
                <Lightbulb className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {formatCurrency(budgetRisk?.overall?.spentAmount)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                of {formatCurrency(budgetRisk?.overall?.allocatedAmount)} approved
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Remaining Budget</span>
                <TrendingDown className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {formatCurrency(budgetRisk?.overall?.remainingAmount)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {budgetRisk?.overall?.consumedPercent !== null &&
                budgetRisk?.overall?.consumedPercent !== undefined
                  ? `${budgetRisk.overall.consumedPercent}% consumed`
                  : 'Zero allocation'}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">YoY Expense Trend</span>
                <TrendingUp className="h-4 w-4 text-slate-600" />
              </div>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {trends?.yoyTrendDirection || 'INSUFFICIENT_DATA'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {trends?.recordedMonthsInFy ?? 0} recorded month(s) in FY {selectedFy}
              </p>
            </Card>
          </div>

          {/* Rule-Based AI Financial Summary */}
          <Card
            title="Rule-Based AI Financial Summary"
            subtitle="Deterministic insights with exact supporting numerical evidence (no fabricated figures)."
          >
            {!summary?.insights?.length ? (
              <EmptyState
                title="No financial insights available"
                description="Add expense or budget records to generate deterministic insights."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {summary.insights.map((item) => {
                  const style = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.info;
                  const Icon = style.icon;
                  return (
                    <div key={item.id} className={`rounded-xl border p-4 ${style.border}`}>
                      <div className="flex items-start gap-2.5">
                        <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${style.iconColor}`} />
                        <div className="space-y-1.5 min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-700 leading-relaxed">{item.message}</p>
                          <p className="text-[11px] font-mono text-slate-500 break-words">
                            Evidence: {JSON.stringify(item.evidence)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card
              title={`Actual vs Approved Budget (FY ${selectedFy})`}
              subtitle="Category-level approved allocation, actual recorded spend, and run-rate projection."
            >
              {budgetChartData.length === 0 ? (
                <EmptyState
                  title={`No budgets found for FY ${selectedFy}`}
                  description="Create category budgets in the Budgets module to see overrun risk."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={budgetChartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip formatter={(value) => formatCurrency(value)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="allocated" name="Approved Budget" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="spent" name="Actual Spent" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                      {hasProjections && (
                        <Bar dataKey="projected" name="Projected Year-End" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card
              title="Year-over-Year Expense Trend"
              subtitle="Recorded annual society expenses across financial years (no interpolation)."
            >
              {yearlyTrendData.length === 0 ? (
                <EmptyState
                  title="No historical expense trend data"
                  description="Record society expenses to visualize year-over-year spending trends."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={yearlyTrendData} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="fy" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip formatter={(value) => formatCurrency(value)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line
                        type="monotone"
                        dataKey="total"
                        name="Recorded Expenses"
                        stroke="#1e3a8a"
                        strokeWidth={2}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Explainable Category Budget Risk Table */}
          <Card
            title="Explainable Budget Overrun Risk Breakdown"
            subtitle="Pace ratio compares % budget consumed against % of April–March financial year elapsed."
          >
            {!budgetRisk?.categories?.length ? (
              <EmptyState
                title="No category budgets to evaluate"
                description={`No category-wise budgets were found for FY ${selectedFy}.`}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold">Category</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Approved</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Spent</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Remaining</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Pace Ratio</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Risk</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {budgetRisk.categories.map((cat) => (
                      <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-900">{cat.categoryName}</td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {formatCurrency(cat.allocatedAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-900 font-medium">
                          {formatCurrency(cat.spentAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {formatCurrency(cat.remainingAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {cat.paceRatio !== null ? cat.paceRatio : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                              RISK_STYLES[cat.riskStatus] || RISK_STYLES.INSUFFICIENT_DATA
                            }`}
                          >
                            {cat.riskStatus}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600 max-w-md">
                          {cat.explanation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Expense Anomaly Detection + Explainable AI */}
          <Card
            title="Expense Anomaly Detection (Explainable AI)"
            subtitle={`Statistical Modified Z-Score (MAD) analysis for FY ${selectedFy}. Decision-support only — flagged items require human review and do not imply fraud.`}
          >
            {anomalyError ? (
              <ErrorMessage message={anomalyError} onRetry={() => loadData(selectedFy)} />
            ) : !anomaliesData ? (
              <EmptyState
                title="No anomaly analysis available"
                description="Refresh to run statistical anomaly detection on recorded expenses."
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Expenses Analysed</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {anomaliesData.totalInTargetFy} in FY{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({anomaliesData.totalHistoricalAnalyzed} total historical)
                      </span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Potential Anomalies</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {anomaliesData.anomaliesCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Data Sufficiency</p>
                    <p className="mt-1">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          anomaliesData.overallSufficiency === 'SUFFICIENT'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : anomaliesData.overallSufficiency === 'EXPLORATORY'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {anomaliesData.overallSufficiency}
                      </span>
                    </p>
                  </div>
                </div>

                {anomaliesData.overallSufficiency === 'INSUFFICIENT_DATA' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <p className="font-semibold">
                      Insufficient Historical Observations for Anomaly Detection
                    </p>
                    <p className="mt-1 text-amber-800">
                      At least 4 comparable expenses per category are required before statistical
                      Modified Z-Score detection can run reliably. No fabricated anomalies are
                      shown.
                    </p>
                    {anomaliesData.warnings?.length > 0 && (
                      <ul className="list-disc pl-4 mt-1 space-y-0.5">
                        {anomaliesData.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {anomaliesData.totalHistoricalAnalyzed === 0 ? (
                  <EmptyState
                    title="No recorded expenses found"
                    description="Record society expenses to enable statistical anomaly detection."
                  />
                ) : anomaliesData.anomaliesCount === 0 &&
                  anomaliesData.overallSufficiency !== 'INSUFFICIENT_DATA' ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      No unusual expense anomalies were detected in FY {selectedFy} among categories
                      with sufficient historical baselines.
                    </span>
                  </div>
                ) : null}

                {anomaliesData.anomalies?.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-semibold">Category</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Median</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Mod Z-Score</th>
                          <th className="px-4 py-2.5 text-left font-semibold">Severity / Conf.</th>
                          <th className="px-4 py-2.5 text-left font-semibold">Explanation & Review</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {anomaliesData.anomalies.map((a) => (
                          <tr key={`${a.expenseId}-${a.categoryId}`} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              {a.categoryName}
                              <div className="text-[11px] font-normal text-slate-500">
                                {a.paymentDate} · {a.isRecurring ? 'Recurring' : 'One-time'}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                              {formatCurrency(a.expenseAmount)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-700">
                              {formatCurrency(a.medianAmount)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700">
                              {a.modifiedZScore !== null ? a.modifiedZScore : 'MAD=0 fallback'}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                                  a.severity === 'HIGH'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : a.severity === 'MEDIUM'
                                      ? 'bg-orange-50 text-orange-700 border-orange-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {a.severity} ({a.confidenceLevel})
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-xs text-slate-700 max-w-md space-y-1">
                              <p>{a.explanation}</p>
                              <p className="text-slate-500">
                                <strong>Recommended:</strong> {a.recommendedAction}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400 break-words">
                                Evidence: {JSON.stringify(a.evidence)}
                              </p>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Maintenance Collection Forecasting */}
          <Card
            title="Maintenance Collection Forecasting"
            subtitle={`Anonymized society-wide collection performance and forecast for FY ${selectedFy} (no individual resident details).`}
          >
            {maintenanceError ? (
              <ErrorMessage message={maintenanceError} onRetry={() => loadData(selectedFy)} />
            ) : !maintenanceForecast ? (
              <EmptyState
                title="No maintenance forecast available"
                description="Refresh to analyze maintenance dues and collection rates."
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Total Dues Raised</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {formatCurrency(maintenanceForecast.totalDues)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {maintenanceForecast.completePeriodsCount} complete period(s) ·{' '}
                      {maintenanceForecast.missingPeriodsCount} missing
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Total Collected / Outstanding</p>
                    <p className="mt-1 text-lg font-bold text-emerald-700">
                      {formatCurrency(maintenanceForecast.totalCollected)}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Outstanding: {formatCurrency(maintenanceForecast.totalOutstanding)}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Collection & Late Rates</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {maintenanceForecast.collectionRatePercent !== null
                        ? `${maintenanceForecast.collectionRatePercent}%`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Late payments:{' '}
                      {maintenanceForecast.latePaymentRatePercent !== null
                        ? `${maintenanceForecast.latePaymentRatePercent}%`
                        : '—'}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs text-slate-500">Next-Month Estimate</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {maintenanceForecast.estimatedNextMonthCollection !== null
                        ? formatCurrency(maintenanceForecast.estimatedNextMonthCollection)
                        : 'Unavailable'}
                    </p>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold mt-0.5 ${
                        maintenanceForecast.forecastStatus === 'READY'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : maintenanceForecast.forecastStatus === 'EXPLORATORY'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {maintenanceForecast.forecastStatus} ({maintenanceForecast.confidenceLevel})
                    </span>
                  </div>
                </div>

                <div
                  className={`rounded-lg border p-3.5 text-xs ${
                    maintenanceForecast.forecastStatus === 'INSUFFICIENT_DATA'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-blue-200 bg-blue-50 text-blue-900'
                  }`}
                >
                  <p className="font-semibold">{maintenanceForecast.explanation}</p>
                  {maintenanceForecast.assumptions?.length > 0 && (
                    <ul className="list-disc pl-4 mt-1.5 space-y-0.5">
                      {maintenanceForecast.assumptions.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  )}
                  {maintenanceForecast.warnings?.length > 0 && (
                    <ul className="list-disc pl-4 mt-1.5 space-y-0.5">
                      {maintenanceForecast.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </PageContainer>
  );
}
