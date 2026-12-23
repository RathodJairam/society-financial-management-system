import { Sparkles } from 'lucide-react';

const HORIZON_OPTIONS = [1, 3, 6];

export function ForecastHorizonSelector({
  horizon,
  onHorizonChange,
  canGenerate,
  generating,
  onGenerate,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
        {HORIZON_OPTIONS.map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => onHorizonChange(h)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              horizon === h
                ? 'bg-navy-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {h}M
          </button>
        ))}
      </div>

      {canGenerate && (
        <button
          type="button"
          disabled={generating}
          onClick={onGenerate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Sparkles className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Generating…' : `Generate ${horizon}M Forecast`}
        </button>
      )}
    </div>
  );
}
