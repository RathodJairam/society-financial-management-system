import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { Card } from '../ui/Card';

export function MaintenanceCollectionChart({ monthlyReport, maintenanceAnalytics, overview }) {
  const hasMonthlyDues = monthlyReport.some(
    (m) => m.maintenanceDue > 0 || m.maintenanceCollected > 0 || m.maintenanceOutstanding > 0
  );

  const totalDue = maintenanceAnalytics?.totalGeneratedDues ?? overview?.maintenance?.totalGenerated ?? 0;
  const totalCollected = maintenanceAnalytics?.totalCollectedPayments ?? overview?.maintenance?.totalCollected ?? 0;
  const totalOutstanding = maintenanceAnalytics?.totalOutstanding ?? overview?.maintenance?.totalOutstanding ?? 0;
  const pct =
    maintenanceAnalytics?.collectionPercentage ??
    overview?.maintenance?.collectionPercentage ??
    (totalDue > 0 ? Number(((totalCollected / totalDue) * 100).toFixed(1)) : 0);
  const clampedPct = Math.min(100, Math.max(0, Number(pct) || 0));

  const paidFamilies = overview?.maintenance?.paidFamilies || 0;
  const pendingFamilies =
    (overview?.maintenance?.unpaidDefaulterFamilies || 0) +
    (overview?.maintenance?.partiallyPaidFamilies || 0);

  return (
    <Card className="p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">
          Maintenance Collection Analytics & Performance
        </h2>
        <p className="text-xs text-slate-500">
          April–March monthly maintenance due, collected, and outstanding balances
        </p>
      </div>

      {/* Collection Performance Progress Bar */}
      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-slate-900">
            Collection: {clampedPct.toFixed(1)}%
          </span>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>
              Collected: <strong className="text-emerald-700">{formatCurrency(totalCollected)}</strong>
            </span>
            <span>
              Pending: <strong className="text-amber-700">{formatCurrency(totalOutstanding)}</strong>
            </span>
            <span>
              Total Due: <strong className="text-slate-900">{formatCurrency(totalDue)}</strong>
            </span>
          </div>
        </div>

        <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-500"
            style={{ width: `${clampedPct}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>Paid Residents/Families: <strong className="text-slate-900">{paidFamilies}</strong></span>
          <span>Pending/Partial Residents: <strong className="text-slate-900">{pendingFamilies}</strong></span>
          <span>Late Fees Applied: <strong className="text-slate-900">{formatCurrency(maintenanceAnalytics?.totalLateFees || 0)}</strong></span>
        </div>
      </div>

      {!hasMonthlyDues ? (
        <EmptyState
          title="No maintenance dues for this period"
          description="Monthly collection performance will display once dues are generated."
        />
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyReport} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="monthName" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(0, 3)} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(val) => formatCurrency(val)} />
              <Legend />
              <Bar dataKey="maintenanceDue" name="Due" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="maintenanceCollected" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="maintenanceOutstanding" name="Outstanding" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
