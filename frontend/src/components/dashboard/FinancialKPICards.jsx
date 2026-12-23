import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileClock,
  Landmark,
  Receipt,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { Card } from '../ui/Card';

function TrendBadge({ percent, label, invertColor = false }) {
  if (percent === null || percent === undefined) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
        No prior period data
      </span>
    );
  }

  const isPositive = percent >= 0;
  const isGood = invertColor ? !isPositive : isPositive;
  const Icon = isPositive ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        isGood ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      <Icon className="h-3 w-3" />
      {Math.abs(percent).toFixed(1)}% vs {label}
    </span>
  );
}

export function FinancialKPICards({ overview, periodLabel, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Card key={idx} className="p-5 animate-pulse">
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="mt-3 h-7 w-40 rounded bg-slate-200" />
            <div className="mt-3 h-4 w-48 rounded bg-slate-100" />
          </Card>
        ))}
      </div>
    );
  }

  if (!overview) return null;

  const { income, balance, previousPeriod, maintenance, expenses } = overview;
  const totalIncome = income?.totalIncome ?? maintenance?.totalCollected ?? 0;
  const totalExpenses = expenses?.totalRecordedExpenses ?? 0;
  const availableBalance = balance?.availableBalance ?? totalIncome - totalExpenses;
  const collectionPct = maintenance?.collectionPercentage ?? 0;
  const pendingCount = expenses?.pendingApprovalCount ?? 0;
  const pendingAmount = expenses?.pendingApprovalAmount ?? 0;

  const cards = [
    {
      title: 'Total Society Income',
      value: formatCurrency(totalIncome),
      subtitle: 'Actual recorded maintenance collections',
      badge: previousPeriod ? (
        <TrendBadge
          percent={previousPeriod.incomeChangePercent}
          label={previousPeriod.label}
        />
      ) : null,
      icon: Wallet,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Total Society Expenses',
      value: formatCurrency(totalExpenses),
      subtitle: `${expenses?.recordedExpenseCount || 0} approved & paid expenses (excludes pending/rejected)`,
      badge: previousPeriod ? (
        <TrendBadge
          percent={previousPeriod.expenseChangePercent}
          label={previousPeriod.label}
          invertColor
        />
      ) : null,
      icon: Receipt,
      tone: 'bg-navy-50 text-navy-700',
    },
    {
      title: 'Available Society Balance',
      value: formatCurrency(availableBalance),
      subtitle: `Income (${formatCurrency(totalIncome)}) − Expenses (${formatCurrency(totalExpenses)}) • ${periodLabel}`,
      badge: (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            availableBalance >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
          }`}
        >
          {availableBalance >= 0 ? 'Surplus' : 'Deficit'}
        </span>
      ),
      icon: Landmark,
      tone: availableBalance >= 0 ? 'bg-sky-50 text-sky-700' : 'bg-rose-50 text-rose-700',
    },
    {
      title: 'Maintenance Collection',
      value: `${collectionPct.toFixed(1)}%`,
      subtitle: `Collected ${formatCurrency(maintenance?.totalCollected)} of ${formatCurrency(maintenance?.totalGenerated)} due`,
      badge: (
        <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-700">
          <CheckCircle2 className="h-3 w-3" />
          {maintenance?.paidFamilies || 0} paid
        </span>
      ),
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Pending Payments',
      value: formatCurrency(maintenance?.totalOutstanding),
      subtitle: `${maintenance?.unpaidDefaulterFamilies || 0} pending/overdue families (${maintenance?.partiallyPaidFamilies || 0} partial)`,
      badge: (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            (maintenance?.totalOutstanding || 0) > 0
              ? 'bg-amber-50 text-amber-700'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          <AlertTriangle className="h-3 w-3" />
          {(maintenance?.totalOutstanding || 0) > 0 ? 'Follow-up needed' : 'All settled'}
        </span>
      ),
      icon: Clock,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      title: 'Pending Expense Approvals',
      value: String(pendingCount),
      subtitle: `Pending amount: ${formatCurrency(pendingAmount)}`,
      badge: (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            pendingCount > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {pendingCount > 0 ? 'Awaiting Checker' : 'Queue clear'}
        </span>
      ),
      icon: FileClock,
      tone: 'bg-slate-100 text-slate-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <Card key={kpi.title} className="p-5 transition-shadow hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {kpi.title}
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900 truncate">{kpi.value}</p>
              </div>
              <div className={`rounded-xl p-2.5 shrink-0 ${kpi.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-600 line-clamp-2">{kpi.subtitle}</p>
            {kpi.badge && <div className="mt-3">{kpi.badge}</div>}
          </Card>
        );
      })}
    </div>
  );
}
