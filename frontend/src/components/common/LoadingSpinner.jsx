import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-navy-700 mb-2.5" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
