import { Scale } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

export function ActualVsPredicted({ analysis }) {
  const comparisons = analysis?.comparisons || [];
  const summary = analysis?.summary || {};

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-navy-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Actual vs Predicted Expense Analysis
            </h2>
            <p className="text-xs text-slate-500">
              Compares completed forecast target months against finalized actual expenses (excludes incomplete future months)
            </p>
          </div>
        </div>

        {summary.periodsCompared > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
              MAE: {formatCurrency(summary.mae)}
            </span>
            {summary.wape !== null && summary.wape !== undefined && (
              <span className="rounded-full bg-navy-50 px-2.5 py-1 font-semibold text-navy-700">
                WAPE: {Number(summary.wape).toFixed(1)}%
              </span>
            )}
          </div>
        )}
      </div>

      {comparisons.length === 0 ? (
        <EmptyState
          title="No completed forecast periods to compare"
          description={
            analysis?.message ||
            'Actual vs predicted errors are only computed after a persisted forecast target month has completed.'
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-2.5 pr-4">Period</th>
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 pr-4 text-right">Predicted</th>
                <th className="py-2.5 pr-4 text-right">Actual</th>
                <th className="py-2.5 pr-4 text-right">Abs. Error</th>
                <th className="py-2.5 text-right">% Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparisons.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {c.period} <span className="text-xs text-slate-500">(FY {c.financialYear})</span>
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-slate-700">{c.modelName}</td>
                  <td className="py-2.5 pr-4 text-right text-slate-800">{formatCurrency(c.predictedAmount)}</td>
                  <td className="py-2.5 pr-4 text-right font-semibold text-slate-900">
                    {formatCurrency(c.actualAmount)}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-amber-700 font-medium">
                    {formatCurrency(c.absoluteError)}
                  </td>
                  <td className="py-2.5 text-right text-xs text-slate-700">
                    {c.percentageError !== null && c.percentageError !== undefined
                      ? `${Number(c.percentageError).toFixed(1)}%`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
