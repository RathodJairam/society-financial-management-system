import { ArrowDownRight, ArrowUpRight, Info, Minus } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

export function PredictionExplanation({ explanation }) {
  const factors = explanation?.factors || [];

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <Info className="h-5 w-5 text-navy-700" />
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Explainable AI – Forecast Drivers
          </h2>
          <p className="text-xs text-slate-500">
            Verified statistical factors calculated from actual recorded society expenses
          </p>
        </div>
      </div>

      {!explanation ? (
        <EmptyState
          title="No explanation generated yet"
          description="Click Generate Forecast to inspect data-backed drivers for the current expense history."
        />
      ) : (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-800">
            {explanation.summary}
          </div>

          {explanation.historical_average !== null && explanation.historical_average !== undefined && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-slate-100 bg-white p-3">
                <span className="text-slate-500">Historical Monthly Average</span>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {formatCurrency(explanation.historical_average)}
                </p>
              </div>
              {explanation.recent_3m_average !== null && explanation.recent_3m_average !== undefined && (
                <div className="rounded-lg border border-slate-100 bg-white p-3">
                  <span className="text-slate-500">Recent 3-Month Average</span>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {formatCurrency(explanation.recent_3m_average)}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {factors.map((f, idx) => {
              const Icon =
                f.direction === 'INCREASING'
                  ? ArrowUpRight
                  : f.direction === 'DECREASING'
                    ? ArrowDownRight
                    : Minus;
              const tone =
                f.direction === 'INCREASING'
                  ? 'bg-amber-50 text-amber-700'
                  : f.direction === 'DECREASING'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600';

              return (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-white p-3 text-xs"
                >
                  <span className={`mt-0.5 rounded-full p-1 shrink-0 ${tone}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">{f.factor}</p>
                    <p className="mt-0.5 text-slate-600">{f.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
