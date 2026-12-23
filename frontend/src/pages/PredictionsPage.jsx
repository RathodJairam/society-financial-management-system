import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { ActualVsPredicted } from '../components/predictions/ActualVsPredicted';
import { ExpenseForecastChart } from '../components/predictions/ExpenseForecastChart';
import { ForecastHorizonSelector } from '../components/predictions/ForecastHorizonSelector';
import { ModelComparison } from '../components/predictions/ModelComparison';
import { PredictionExplanation } from '../components/predictions/PredictionExplanation';
import { PredictionHistory } from '../components/predictions/PredictionHistory';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  fetchActualVsPredicted,
  fetchHistoricalMonthlyExpenses,
  fetchLatestPrediction,
  fetchModelComparison,
  fetchPredictionDataSummary,
  fetchPredictionHistory,
  generatePrediction,
} from '../services/predictionService';
import { formatCurrency } from '../utils/formatters';
import { ROLES } from '../utils/roles';

const HORIZON_OPTIONS = [1, 3, 6];

const CONFIDENCE_STYLES = {
  HIGH: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MEDIUM: 'bg-blue-50 text-blue-700 border-blue-200',
  LOW: 'bg-amber-50 text-amber-700 border-amber-200',
  INSUFFICIENT: 'bg-rose-50 text-rose-700 border-rose-200',
};

const SUFFICIENCY_LABELS = {
  NO_DATA: 'No Data',
  INSUFFICIENT: 'Insufficient',
  BASELINE_ONLY: 'Baseline Only',
  SUFFICIENT_LINEAR: 'Linear Ready',
  SUFFICIENT_SEASONAL: 'Seasonal Ready',
};

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PredictionsPage() {
  const { user } = useAuth();
  const canGenerate = user?.role === ROLES.ADMIN || user?.role === ROLES.TREASURER;

  const [horizon, setHorizon] = useState(3);
  const [dataSummary, setDataSummary] = useState(null);
  const [historical, setHistorical] = useState(null);
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState({ runs: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } });
  const [historyPage, setHistoryPage] = useState(1);

  const [lastGenerateResponse, setLastGenerateResponse] = useState(null);
  const [modelComparison, setModelComparison] = useState(null);
  const [actualVsPredicted, setActualVsPredicted] = useState(null);
  const [historyHorizonFilter, setHistoryHorizonFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const loadAll = useCallback(async (selectedHorizon, selectedPage) => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, histRes, latRes, runRes, compRes, avpRes] = await Promise.all([
        fetchPredictionDataSummary(),
        fetchHistoricalMonthlyExpenses(),
        fetchLatestPrediction(selectedHorizon),
        fetchPredictionHistory({ page: selectedPage, limit: 10 }),
        fetchModelComparison().catch(() => null),
        fetchActualVsPredicted(24).catch(() => null),
      ]);
      setDataSummary(sumRes?.data || null);
      setHistorical(histRes?.data || null);
      setLatest(latRes?.data || null);
      setHistory(
        runRes?.data || { runs: [], pagination: { page: selectedPage, limit: 10, total: 0, totalPages: 0 } }
      );
      setModelComparison(compRes?.data || null);
      setActualVsPredicted(avpRes?.data || null);
    } catch (err) {
      setError(err?.message || 'Unable to load AI prediction data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAll(horizon, historyPage);
    });
    return () => {
      active = false;
    };
  }, [horizon, historyPage, loadAll]);

  const handleGenerate = async () => {
    if (!canGenerate || generating) return;
    setGenerating(true);
    setError('');
    try {
      const res = await generatePrediction(horizon);
      const payload = res?.data || null;
      setLastGenerateResponse(payload);
      if (payload?.persisted) {
        setToast({
          type: 'success',
          message: `Prediction generated and saved (${horizon}-month horizon).`,
        });
      } else {
        setToast({
          type: 'warning',
          message: res?.message || 'Actual historical data is insufficient; no forecast was saved.',
        });
      }
      const [latRes, runRes, compRes, avpRes] = await Promise.all([
        fetchLatestPrediction(horizon),
        fetchPredictionHistory({ page: 1, limit: 10 }),
        fetchModelComparison().catch(() => null),
        fetchActualVsPredicted(24).catch(() => null),
      ]);
      setLatest(latRes?.data || null);
      setHistory(runRes?.data || { runs: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } });
      if (payload?.modelComparison) {
        setModelComparison({
          source: 'LIVE_EVALUATION',
          selectedModel: payload.modelComparison.selected_model,
          selectionReason: payload.modelComparison.selection_reason,
          models: (payload.modelComparison.models || []).map((m) => ({
            modelName: m.model_name,
            mae: m.mae,
            rmse: m.rmse,
            mape: m.mape,
            testMonths: m.windows_evaluated,
            isBaseline: m.is_baseline,
            isSelected: m.is_selected,
          })),
        });
      } else if (compRes?.data) {
        setModelComparison(compRes.data);
      }
      if (avpRes?.data) setActualVsPredicted(avpRes.data);
      setHistoryPage(1);
    } catch (err) {
      const msg = err?.message || 'Failed to generate prediction.';
      setError(msg);
      setToast({ type: 'error', message: msg });
    } finally {
      setGenerating(false);
    }
  };

  // Compute chart series strictly from real API responses (missing months remain null / omitted)
  const timelineChartData = useMemo(() => {
    const actualPoints = (historical?.series || [])
      .filter((pt) => pt.dataStatus === 'RECORDED' && pt.totalAmount !== null)
      .map((pt) => ({
        period: pt.period,
        actual: Number(pt.totalAmount),
        forecast: null,
      }));

    const forecastPoints = (latest?.monthlyTotals || []).map((pt) => ({
      period: pt.period,
      actual: null,
      forecast: Number(pt.predictedAmount),
    }));

    return [...actualPoints, ...forecastPoints];
  }, [historical, latest]);

  const categoryChartData = useMemo(() => {
    if (latest?.categories?.length) {
      return latest.categories.map((c) => ({
        name: c.categoryName,
        amount: Number(c.horizonTotal || 0),
        mode: 'FORECAST',
      }));
    }
    return (dataSummary?.categories || []).map((c) => ({
      name: c.categoryName,
      amount: Number(c.totalAmount || 0),
      activeMonths: Number(c.activeMonths || 0),
      mode: 'ACTUAL',
    }));
  }, [latest, dataSummary]);

  const overview = dataSummary?.overview;
  const actualMonthlyAvg = useMemo(() => {
    if (latest?.historicalAverage !== null && latest?.historicalAverage !== undefined) {
      return latest.historicalAverage;
    }
    if (overview?.recordedMonths > 0 && overview?.totalAmount >= 0) {
      return overview.totalAmount / overview.recordedMonths;
    }
    return null;
  }, [latest, overview]);

  const effectiveConfidence =
    latest?.confidenceLevel ||
    lastGenerateResponse?.confidenceLevel ||
    (overview?.recordedMonths >= 6 ? 'LOW' : 'INSUFFICIENT');

  const isInsufficient =
    !latest &&
    (lastGenerateResponse?.confidenceLevel === 'INSUFFICIENT' ||
      overview?.overallSufficiency === 'INSUFFICIENT' ||
      overview?.overallSufficiency === 'BASELINE_ONLY' ||
      overview?.overallSufficiency === 'NO_DATA');

  const warningMessages = useMemo(() => {
    const list = [];
    if (lastGenerateResponse?.warnings?.length) list.push(...lastGenerateResponse.warnings);
    if (dataSummary?.recommendations?.length) list.push(...dataSummary.recommendations);
    return Array.from(new Set(list));
  }, [lastGenerateResponse, dataSummary]);

  return (
    <PageContainer
      title="AI Expense Predictions"
      description="Actual-data expense forecasting powered by the internal FastAPI ML service."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
            {HORIZON_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setHorizon(opt)}
                disabled={generating}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  horizon === opt
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt} {opt === 1 ? 'Month' : 'Months'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => loadAll(horizon, historyPage)}
            disabled={loading || generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canGenerate && (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating || loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Sparkles className={`h-3.5 w-3.5 ${generating ? 'animate-pulse' : ''}`} />
              {generating ? 'Generating…' : 'Generate Prediction'}
            </button>
          )}
        </div>
      }
    >
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      {error && <ErrorMessage message={error} onRetry={() => loadAll(horizon, historyPage)} />}

      {loading && !dataSummary ? (
        <LoadingSpinner label="Loading AI prediction data and historical quality metrics…" />
      ) : (
        <>
          {/* Insufficient-Data / Honest Status Banner */}
          {isInsufficient && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold">
                    Insufficient Historical Data for Reliable AI Forecasts
                  </h2>
                  <p className="text-xs leading-relaxed text-amber-800">
                    The society database currently has{' '}
                    <strong>{overview?.recordedMonths ?? 0} recorded month(s)</strong> across a{' '}
                    <strong>{overview?.spanMonths ?? 0}-month</strong> span with{' '}
                    <strong>{overview?.missingMonthsCount ?? 0} missing month(s)</strong>. More
                    continuous monthly expense history is required before the model can generate
                    trustworthy forecasts. No fabricated prediction amounts, synthetic demo
                    metrics, or legacy seeded rows are displayed here.
                  </p>
                  {warningMessages.length > 0 && (
                    <ul className="list-disc pl-4 pt-1 text-xs text-amber-800 space-y-0.5">
                      {warningMessages.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* KPI Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Prediction Status</span>
                <BrainCircuit className="h-4 w-4 text-blue-700" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    CONFIDENCE_STYLES[effectiveConfidence] || CONFIDENCE_STYLES.INSUFFICIENT
                  }`}
                >
                  {effectiveConfidence}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Horizon: {horizon} {horizon === 1 ? 'month' : 'months'}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Predicted Total ({horizon}M)
                </span>
                <Sparkles className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {latest?.totalPredictedExpense !== undefined && latest?.totalPredictedExpense !== null
                  ? formatCurrency(latest.totalPredictedExpense)
                  : 'Not available'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {latest ? `${latest.modelName} (${latest.modelVersion})` : 'Awaiting sufficient history'}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Historical Monthly Avg</span>
                <BarChart3 className="h-4 w-4 text-slate-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {actualMonthlyAvg !== null ? formatCurrency(actualMonthlyAvg) : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                From actual recorded months only
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Historical Coverage</span>
                <Database className="h-4 w-4 text-slate-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {overview ? `${overview.recordedMonths} / ${overview.spanMonths}` : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {latest?.generatedAt
                  ? `Last run: ${formatDateTime(latest.generatedAt)}`
                  : 'Recorded / span months'}
              </p>
            </Card>
          </div>

          {/* Role indicator for view-only users */}
          {!canGenerate && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              <ShieldAlert className="h-4 w-4 text-slate-500 shrink-0" />
              <span>
                You have <strong>read-only</strong> access to AI Predictions. Only ADMIN and
                TREASURER can trigger new prediction runs.
              </span>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card
              title="Actual Monthly Expenses vs Forecast"
              subtitle="Recorded months only (missing months are omitted, not zero-filled)."
            >
              {timelineChartData.length === 0 ? (
                <EmptyState
                  title="No historical expenses recorded"
                  description="Record society expenses to see monthly trends and forecast comparisons."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={timelineChartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip formatter={(value) => formatCurrency(value)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="actual" name="Actual Recorded" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                      {latest?.monthlyTotals?.length > 0 && (
                        <Bar dataKey="forecast" name="Forecast" fill="#059669" radius={[4, 4, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card
              title={
                latest?.categories?.length
                  ? `Category-Wise Forecast (${horizon}M)`
                  : 'Category-Wise Actual Totals'
              }
              subtitle={
                latest?.categories?.length
                  ? 'Projected spend per expense category from latest saved run.'
                  : 'No valid forecast saved yet; showing actual recorded totals per category.'
              }
            >
              {categoryChartData.length === 0 ? (
                <EmptyState
                  title="No category data available"
                  description="Expense categories will appear once records are added."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryChartData}
                      layout="vertical"
                      margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={130}
                        tick={{ fontSize: 11, fill: '#475569' }}
                      />
                      <Tooltip formatter={(value) => formatCurrency(value)} />
                      <Bar
                        dataKey="amount"
                        name={latest?.categories?.length ? 'Forecast Total' : 'Actual Total'}
                        radius={[0, 4, 4, 0]}
                      >
                        {categoryChartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={entry.mode === 'FORECAST' ? '#059669' : '#334155'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Category Readiness Table */}
          <Card
            title="Category Data Sufficiency"
            subtitle="Readiness of each expense category for reliable AI forecasting."
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Category</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Txns</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Active Months</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actual Total</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(dataSummary?.categories || []).map((cat) => (
                    <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{cat.categoryName}</td>
                      <td className="px-4 py-2.5 text-right text-slate-700">{cat.transactionCount}</td>
                      <td className="px-4 py-2.5 text-right text-slate-700">{cat.activeMonths}</td>
                      <td className="px-4 py-2.5 text-right text-slate-900 font-medium">
                        {formatCurrency(cat.totalAmount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                            cat.sufficiencyStatus === 'SUFFICIENT_SEASONAL' ||
                            cat.sufficiencyStatus === 'SUFFICIENT_LINEAR'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {SUFFICIENCY_LABELS[cat.sufficiencyStatus] || cat.sufficiencyStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Prediction History */}
          <Card
            title="Prediction Run History"
            subtitle="Persisted actual forecast runs (legacy seeded rows are excluded)."
          >
            {history.runs.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No saved prediction runs yet"
                description="Once sufficient continuous monthly expense history is recorded, generated forecasts will appear here."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-semibold">Run ID</th>
                        <th className="px-4 py-2.5 text-left font-semibold">Generated At</th>
                        <th className="px-4 py-2.5 text-center font-semibold">Horizon</th>
                        <th className="px-4 py-2.5 text-left font-semibold">Model</th>
                        <th className="px-4 py-2.5 text-left font-semibold">Confidence</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Forecast Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.runs.map((run) => (
                        <tr key={run.runId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-600" title={run.runId}>
                            {run.runId.slice(0, 8)}…
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{formatDateTime(run.generatedAt)}</td>
                          <td className="px-4 py-2.5 text-center text-slate-700">{run.horizonMonths}M</td>
                          <td className="px-4 py-2.5 text-slate-700">
                            {run.modelName} ({run.modelVersion})
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                                CONFIDENCE_STYLES[run.confidenceLevel] || CONFIDENCE_STYLES.INSUFFICIENT
                              }`}
                            >
                              {run.confidenceLevel}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                            {formatCurrency(run.totalPredictedExpense)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {history.pagination.totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {history.pagination.page} of {history.pagination.totalPages} ({history.pagination.total} runs)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={historyPage <= 1}
                        onClick={() => setHistoryPage((p) => p - 1)}
                        className="rounded border border-slate-200 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={historyPage >= history.pagination.totalPages}
                        onClick={() => setHistoryPage((p) => p + 1)}
                        className="rounded border border-slate-200 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>

          {latest && (
            <div className="flex items-center gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Showing persisted actual forecast run <code>{latest.runId}</code> using{' '}
                {latest.dataPointsUsed} historical observations.
              </span>
            </div>
          )}

          {/* Phase 9.2: Advanced Forecast Chart, Model Comparison, Explainable AI & Actual vs Predicted */}
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Forecast Controls
              </span>
              <ForecastHorizonSelector
                horizon={horizon}
                onHorizonChange={setHorizon}
                canGenerate={canGenerate}
                generating={generating}
                onGenerate={handleGenerate}
              />
            </div>

            <ExpenseForecastChart
              historicalMonths={(historical?.series || []).filter(
                (pt) => pt.dataStatus === 'RECORDED' && pt.totalAmount !== null
              )}
              forecastPoints={
                latest?.monthlyTotals?.length
                  ? latest.monthlyTotals
                  : lastGenerateResponse?.monthlyTotals || []
              }
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <ModelComparison comparison={modelComparison} />
              <PredictionExplanation explanation={lastGenerateResponse?.explanation || null} />
            </div>

            <ActualVsPredicted analysis={actualVsPredicted} />

            <PredictionHistory
              history={history}
              horizonFilter={historyHorizonFilter}
              onHorizonFilterChange={setHistoryHorizonFilter}
              onPageChange={setHistoryPage}
            />
          </div>
        </>
      )}
    </PageContainer>
  );
}
