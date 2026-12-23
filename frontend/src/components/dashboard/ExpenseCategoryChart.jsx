import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

const CATEGORY_COLORS = [
  '#163056',
  '#255594',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#64748b',
  '#94a3b8',
];

export function ExpenseCategoryChart({ expenseAnalytics }) {
  const byCategory = expenseAnalytics?.byCategory || [];

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Expense Category Breakdown
          </h2>
          <p className="text-xs text-slate-500">
            Approved & recorded expenses by category ({formatCurrency(expenseAnalytics?.totalRecordedExpenses || 0)} total)
          </p>
        </div>
        {expenseAnalytics?.highestExpenseCategory && (
          <span className="rounded-full bg-navy-50 px-2.5 py-1 text-xs font-medium text-navy-700">
            Top: {expenseAnalytics.highestExpenseCategory}
          </span>
        )}
      </div>

      {byCategory.length === 0 ? (
        <EmptyState
          title="No recorded expenses"
          description="No approved & paid expenses found for the selected filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-center">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byCategory}
                  dataKey="totalAmount"
                  nameKey="categoryName"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {byCategory.map((entry, idx) => (
                    <Cell
                      key={entry.categoryId}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5">
            {byCategory.map((cat, idx) => (
              <div
                key={cat.categoryId}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                  />
                  <span className="font-medium text-slate-800 truncate">{cat.categoryName}</span>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <p className="font-semibold text-slate-900">{formatCurrency(cat.totalAmount)}</p>
                  <p className="text-[11px] text-slate-500">
                    {Number(cat.percentageContribution || 0).toFixed(1)}% • {cat.expenseCount} tx
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
