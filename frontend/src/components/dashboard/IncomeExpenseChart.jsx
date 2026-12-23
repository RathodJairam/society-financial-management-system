import { BarChart3, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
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

export function IncomeExpenseChart({ monthlyReport }) {
  const [chartMode, setChartMode] = useState('bar');
  const hasData = monthlyReport.some(
    (m) => m.totalIncome > 0 || m.recordedExpenses > 0
  );

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Income vs Expenses (April–March)
          </h2>
          <p className="text-xs text-slate-500">
            Monthly collected maintenance vs recorded expenses and net balance
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start">
          <button
            type="button"
            onClick={() => setChartMode('bar')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              chartMode === 'bar' ? 'bg-white text-navy-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Bar
          </button>
          <button
            type="button"
            onClick={() => setChartMode('line')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              chartMode === 'line' ? 'bg-white text-navy-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Line
          </button>
        </div>
      </div>

      {!hasData ? (
        <EmptyState
          title="No monthly financial activity"
          description="No maintenance collections or recorded expenses match the selected filters."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'bar' ? (
              <BarChart data={monthlyReport} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="monthName" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(0, 3)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="totalIncome" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recordedExpenses" name="Expenses" fill="#163056" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <LineChart data={monthlyReport} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="monthName" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(0, 3)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Line type="monotone" dataKey="totalIncome" name="Income" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="recordedExpenses" name="Expenses" stroke="#163056" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="netBalance" name="Net Balance" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
