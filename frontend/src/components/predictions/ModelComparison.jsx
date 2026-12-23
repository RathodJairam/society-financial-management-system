import { CheckCircle2, Cpu } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

export function ModelComparison({ comparison }) {
  const models = comparison?.models || [];

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-navy-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ML Model Comparison & Selection
            </h2>
            <p className="text-xs text-slate-500">
              Chronological expanding-window evaluation (no future data leakage)
            </p>
          </div>
        </div>
        {comparison?.selectedModel && comparison.selectedModel !== 'NONE' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 self-start">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Selected: {comparison.selectedModel}
          </span>
        )}
      </div>

      {comparison?.selectionReason && (
        <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">Selection Basis: </span>
          {comparison.selectionReason}
        </div>
      )}

      {models.length === 0 ? (
        <EmptyState
          title="Model comparison unavailable"
          description="At least 6 continuous recorded expense months are required to run chronological model comparison."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 pr-4">Type</th>
                <th className="py-2.5 pr-4 text-right">MAE</th>
                <th className="py-2.5 pr-4 text-right">RMSE</th>
                <th className="py-2.5 pr-4 text-right">MAPE</th>
                <th className="py-2.5 pr-4 text-right">Windows</th>
                <th className="py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {models.map((m) => (
                <tr key={m.modelName} className={m.isSelected ? 'bg-emerald-50/40' : 'hover:bg-slate-50/60'}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{m.modelName}</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600">
                    {m.isBaseline ? 'Baseline' : 'ML Model'}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-medium text-slate-800">
                    {m.mae !== null && m.mae !== undefined ? formatCurrency(m.mae) : '—'}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-slate-700">
                    {m.rmse !== null && m.rmse !== undefined ? formatCurrency(m.rmse) : '—'}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-slate-700">
                    {m.mape !== null && m.mape !== undefined ? `${Number(m.mape).toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-xs text-slate-600">
                    {m.testMonths ?? m.windowsEvaluated ?? 0}
                  </td>
                  <td className="py-2.5 text-right">
                    {m.isSelected ? (
                      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Selected
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Evaluated</span>
                    )}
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
