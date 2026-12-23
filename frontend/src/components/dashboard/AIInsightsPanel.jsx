import { AlertCircle, ArrowRight, BrainCircuit, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatters';
import { Card } from '../ui/Card';

export function AIInsightsPanel({
  latestPrediction,
  budgetRisk,
  intelligenceSummary,
  anomalies,
  maintenanceForecast,
  loading,
  error,
}) {
  const pred = latestPrediction?.latestRun || null;
  const predSummary = pred?.summary || null;
  const hasForecast = Boolean(predSummary && predSummary.totalPredictedExpense !== null);
  const insights = intelligenceSummary?.insights || [];
  const overallRisk = budgetRisk?.overall?.riskStatus || 'INSUFFICIENT_DATA';

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-navy-50 p-2 text-navy-700">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              AI-Powered Financial Insights & Forecasts
            </h2>
            <p className="text-xs text-slate-500">
              Read-only predictions & statistical observations (strictly separate from actual ledger)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium">
          <Link
            to="/predictions"
            className="inline-flex items-center gap-1 text-navy-700 hover:text-navy-900"
          >
            AI Predictions <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/intelligence"
            className="inline-flex items-center gap-1 text-navy-700 hover:text-navy-900"
          >
            Financial Intelligence <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 animate-pulse">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Predicted Future Expense */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-navy-600" />
                  AI Expense Forecast
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-700 border border-slate-200">
                  {predSummary?.confidenceLevel || 'INSUFFICIENT'}
                </span>
              </div>
              {hasForecast ? (
                <>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {formatCurrency(predSummary.totalPredictedExpense)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Horizon: {predSummary.horizonMonths} month(s) • Model: {predSummary.modelName}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    Insufficient Historical Data
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    At least 6 recorded expense months are required before persisting a forecast.
                  </p>
                </>
              )}
            </div>

            {/* Budget Pressure */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-navy-600" />
                  Budget Pressure
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-700 border border-slate-200">
                  {overallRisk}
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {budgetRisk?.overall?.allocatedAmount
                  ? `${Number(budgetRisk.overall.consumedPercent || 0).toFixed(1)}% Consumed`
                  : 'No Budget Set'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {budgetRisk?.recordedMonths || 0} of {budgetRisk?.elapsedMonths || 0} elapsed FY months have recorded expenses.
              </p>
            </div>

            {/* Anomalies & Collection Forecast */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-navy-600" />
                  Anomalies & Collection
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-700 border border-slate-200">
                  {anomalies?.sufficiencyStatus || 'INSUFFICIENT_DATA'}
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {anomalies?.flaggedCount ?? 0} Flagged
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Collection forecast status: {maintenanceForecast?.sufficiencyStatus || 'INSUFFICIENT_DATA'}
              </p>
            </div>
          </div>

          {insights.length > 0 && (
            <div className="space-y-2">
              {insights.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700"
                >
                  <span className="font-semibold text-slate-900">{item.title}: </span>
                  {item.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
