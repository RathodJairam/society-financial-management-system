import { Search } from 'lucide-react';
import { Card } from '../ui/Card';

const CATEGORIES = [
  '',
  'MAINTENANCE_RECEIPT',
  'EXPENSE_INVOICE',
  'PAYMENT_PROOF',
  'VENDOR_QUOTATION',
  'FINANCIAL_STATEMENT',
  'BUDGET_DOCUMENT',
  'SOCIETY_DOCUMENT',
  'OTHER',
];

export function DocumentFilters({ filters, isAdmin, onChange, onReset }) {
  return (
    <Card className="p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
            <Search className="h-3.5 w-3.5" /> Search Title / File
          </label>
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange('search', e.target.value)}
            placeholder="Search documents…"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
          <select
            value={filters.category}
            onChange={(e) => onChange('category', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c || 'ALL'} value={c}>
                {c ? c.replaceAll('_', ' ') : 'All Categories'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">From Date</label>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => onChange('startDate', e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">To Date</label>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => onChange('endDate', e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <select
              value={filters.status}
              onChange={(e) => onChange('status', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            >
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          )}
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            Reset
          </button>
        </div>
      </div>
    </Card>
  );
}
