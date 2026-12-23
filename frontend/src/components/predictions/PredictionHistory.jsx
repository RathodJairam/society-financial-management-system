import { CalendarClock, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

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

export function PredictionHistory({ history, horizonFilter, onHorizonFilterChange, onPageChange }) {
  const runs = (history?.runs || []).filter((r) =>
    horizonFilter === 'ALL' ? true : Number(r.horizonMonths) === Number(horizonFilter)
  );
  const pagination = history?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-navy-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Persisted Prediction History
            </h2>
            <p className="text-xs text-slate-500">
              Immutable historical forecast runs stored separately from actual transactions
            </p>
          </div>
        </div>

        <select
          value={horizonFilter}
          onChange={(e) => onHorizonFilterChange(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-navy-500 focus:outline-none self-start sm:self-auto"
        >
          <option value="ALL">All Horizons</option>
          <option value="1">1 Month</option>
          <option value="3">3 Months</option>
          <option value="6">6 Months</option>
        </select>
      </div>

      {runs.length === 0 ? (
        <EmptyState
          title="No persisted prediction runs"
          description="Only forecasts with sufficient historical coverage (>= 6 continuous months) are persisted."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pr-4">Generated At</th>
                  <th className="py-2.5 pr-4">Target Range</th>
                  <th className="py-2.5 pr-4">Horizon</th>
                  <th className="py-2.5 pr-4">Model</th>
                  <th className="py-2.5 pr-4">Confidence</th>
                  <th className="py-2.5 text-right">Predicted Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((r) => (
                  <tr key={r.runId} className="hover:bg-slate-50/60">
                    <td className="py-2.5 pr-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(r.generatedAt)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {r.firstTargetPeriod} → {r.lastTargetPeriod}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-700">{r.horizonMonths}M</td>
                    <td className="py-2.5 pr-4 text-xs font-medium text-slate-800">
                      {r.modelName} ({r.modelVersion})
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {r.confidenceLevel}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(r.totalPredictedExpense)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Page {pagination.page} of {Math.max(1, pagination.totalPages)} ({pagination.total} runs)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
