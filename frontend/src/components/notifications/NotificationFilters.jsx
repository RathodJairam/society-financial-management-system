const CATEGORIES = [
  { value: 'ALL', label: 'All' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'APPROVAL', label: 'Approval' },
  { value: 'ANNOUNCEMENT', label: 'Announcement' },
  { value: 'SYSTEM', label: 'System' },
];

export function NotificationFilters({
  category,
  unreadOnly,
  onCategoryChange,
  onUnreadOnlyChange,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => onCategoryChange(c.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              category === c.value
                ? 'bg-navy-700 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(e) => onUnreadOnlyChange(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
        />
        Unread only
      </label>
    </div>
  );
}
