import { AlertCircle } from 'lucide-react';

export function ErrorMessage({
  title = 'Something went wrong',
  message = 'Unable to load the requested information.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3 text-rose-900"
    >
      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-rose-700 mt-0.5">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}
