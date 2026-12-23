import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

export function ExpenseForecastChart({ historicalMonths, forecastPoints }) {
  const chartData = [
    ...(historicalMonths || []).map((m) => ({
      period: m.period || `${m.year}-${String(m.month).padStart(2, '0')}`,
      actualAmount: Number(m.totalAmount || 0),
      predictedAmount: null,
    })),
    ...(forecastPoints || []).map((f) => ({
      period: f.period,
      actualAmount: null,
      predictedAmount: Number(f.predictedAmount ?? f.predicted_amount ?? 0),
    })),
  ];

  return (
    <Card className="p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">
          Historical Actuals vs Future AI Forecast
        </h2>
        <p className="text-xs text-slate-500">
          Actual recorded expenses (navy) clearly separated from predicted future months (amber)
        </p>
      </div>

      {chartData.length === 0 ? (
        <EmptyState
          title="No expense timeline available"
          description="Historical and forecast bars will appear once recorded expenses exist."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(val) => (val !== null ? formatCurrency(val) : '—')} />
              <Legend />
              <Bar dataKey="actualAmount" name="Actual Recorded" fill="#163056" radius={[4, 4, 0, 0]}>
                {chartData.map((entry, idx) => (
                  <Cell key={`act-${idx}`} fill="#163056" />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="predictedAmount"
                name="AI Predicted"
                stroke="#f59e0b"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={{ r: 4, fill: '#f59e0b' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
