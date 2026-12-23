import { Calendar, Filter, RotateCcw } from 'lucide-react';
import { Card } from '../ui/Card';

const DATE_PRESETS = [
  { value: 'CURRENT_FY', label: 'Current Financial Year' },
  { value: 'PREV_FY', label: 'Previous Financial Year' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' },
  { value: 'LAST_3_MONTHS', label: 'Last 3 Months' },
  { value: 'LAST_6_MONTHS', label: 'Last 6 Months' },
  { value: 'ALL_TIME', label: 'All Time' },
  { value: 'CUSTOM', label: 'Custom Date Range' },
];

const PAYMENT_STATUSES = [
  { value: '', label: 'All Payment Statuses' },
  { value: 'PAID', label: 'Paid' },
  { value: 'PARTIAL', label: 'Partial' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'OVERDUE', label: 'Overdue' },
];

export function DashboardFilters({
  filters,
  fyOptions,
  filterOptions,
  onPresetChange,
  onFieldChange,
  onReset,
}) {
  const categories = filterOptions?.categories || [];
  const wings = filterOptions?.wings || [];

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 flex-1">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-navy-600" />
              Period Preset
            </label>
            <select
              value={filters.preset}
              onChange={(e) => onPresetChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-navy-500 focus:outline-none"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Financial Year (Apr–Mar)
            </label>
            <select
              value={filters.financialYear}
              onChange={(e) => onFieldChange('financialYear', e.target.value)}
              disabled={filters.preset === 'CUSTOM'}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 disabled:bg-slate-50 disabled:text-slate-400 focus:border-navy-500 focus:outline-none"
            >
              <option value="ALL">All Financial Years</option>
              {fyOptions.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
            </select>
          </div>

          {filters.preset === 'CUSTOM' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Start Date</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => onFieldChange('startDate', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-navy-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">End Date</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => onFieldChange('endDate', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-navy-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Filter className="h-3.5 w-3.5 text-navy-600" />
              Expense Category
            </label>
            <select
              value={filters.categoryId}
              onChange={(e) => onFieldChange('categoryId', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-navy-500 focus:outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Building / Wing</label>
            <select
              value={filters.wing}
              onChange={(e) => onFieldChange('wing', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-navy-500 focus:outline-none"
            >
              <option value="">All Wings</option>
              {wings.map((w) => (
                <option key={w} value={w}>
                  Wing {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Payment Status</label>
            <select
              value={filters.paymentStatus}
              onChange={(e) => onFieldChange('paymentStatus', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-navy-500 focus:outline-none"
            >
              {PAYMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          Reset
        </button>
      </div>
    </Card>
  );
}
