import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

export function MonthlyTrendChart({ monthlyReport }) {
  const hasData = monthlyReport.some(
    (m) => m.totalIncome > 0 || m.recordedExpenses > 0 || m.netBalance !== 0
  );

  return (
    <Card className="p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">
          Monthly Financial Trend
        </h2>
        <p className="text-xs text-slate-500">
          Income, expenses, and net balance trajectory across the financial year
        </p>
      </div>

      {!hasData ? (
        <EmptyState
          title="No trend data available"
          description="Monthly financial trends will appear once payments or expenses are recorded."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyReport} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="monthName" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(0, 3)} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(val) => formatCurrency(val)} />
              <Legend />
              <Line type="monotone" dataKey="totalIncome" name="Income" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="recordedExpenses" name="Expenses" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="netBalance" name="Net Balance" stroke="#163056" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
