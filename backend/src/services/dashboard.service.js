import {
  getExpenseAnalyticsData,
  getMaintenanceAnalyticsData,
  getMonthlyIncomeAndExpense,
  getOverviewStats,
  getPeriodTotals,
  getRecentTransactionsData,
} from '../models/dashboard.model.js';
import { getBudgetSummary } from './budget.service.js';
import { getCachedValue, setCachedValue } from '../utils/memoryCache.js';

const APRIL_TO_MARCH_MONTHS = [
  { month: 4, label: 'April' },
  { month: 5, label: 'May' },
  { month: 6, label: 'June' },
  { month: 7, label: 'July' },
  { month: 8, label: 'August' },
  { month: 9, label: 'September' },
  { month: 10, label: 'October' },
  { month: 11, label: 'November' },
  { month: 12, label: 'December' },
  { month: 1, label: 'January' },
  { month: 2, label: 'February' },
  { month: 3, label: 'March' },
];

function parseCommonFilters(query = {}) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const startDate = query.startDate ? String(query.startDate).trim() : null;
  const endDate = query.endDate ? String(query.endDate).trim() : null;
  const categoryId = query.categoryId ? Number(query.categoryId) : null;
  const wing = typeof query.wing === 'string' && query.wing.trim() !== '' ? query.wing.trim() : null;
  const paymentStatus =
    typeof query.paymentStatus === 'string' && query.paymentStatus.trim() !== ''
      ? query.paymentStatus.trim().toUpperCase()
      : null;

  return { financialYear, startDate, endDate, categoryId, wing, paymentStatus };
}

function getPreviousFilterPeriod({ financialYear, startDate, endDate }) {
  if (startDate && endDate) {
    const startMs = Date.parse(`${startDate}T00:00:00Z`);
    const endMs = Date.parse(`${endDate}T00:00:00Z`);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      const spanDays = Math.round((endMs - startMs) / 86400000) + 1;
      const prevEnd = new Date(startMs - 86400000);
      const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
      return {
        label: `${prevStart.toISOString().slice(0, 10)} to ${prevEnd.toISOString().slice(0, 10)}`,
        startDate: prevStart.toISOString().slice(0, 10),
        endDate: prevEnd.toISOString().slice(0, 10),
      };
    }
  }

  if (financialYear) {
    const [startYr] = financialYear.split('-').map(Number);
    const prevFy = `${startYr - 1}-${startYr}`;
    return {
      label: `FY ${prevFy}`,
      financialYear: prevFy,
    };
  }

  return null;
}

function calcPercentChange(current, previous) {
  if (previous === null || previous === undefined || previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(2));
}

export async function getDashboardOverview(query) {
  const filters = parseCommonFilters(query);
  const cacheKey = `dashboard:overview:${JSON.stringify(filters)}`;
  const cached = getCachedValue(cacheKey);
  if (cached) {
    return cached;
  }

  const prevSpec = getPreviousFilterPeriod(filters);

  const [stats, prevTotals] = await Promise.all([
    getOverviewStats(filters),
    prevSpec
      ? getPeriodTotals({
          ...filters,
          financialYear: prevSpec.financialYear || null,
          startDate: prevSpec.startDate || null,
          endDate: prevSpec.endDate || null,
        })
      : Promise.resolve(null),
  ]);

  const annualBudget = Number(stats.budget.total_annual_budget || 0);
  const actualExpenses = Number(stats.expenses.total_recorded_expenses || 0);
  const totalIncome = Number(stats.payments.total_collected || 0);
  const totalGenerated = Number(stats.dues.total_generated || 0);
  const totalOutstanding = Number(stats.dues.total_outstanding || 0);
  const availableBalance = Number((totalIncome - actualExpenses).toFixed(2));
  const collectionPercentage =
    totalGenerated > 0 ? Number(((totalIncome / totalGenerated) * 100).toFixed(2)) : 0;
  const remainingBudget = Number((annualBudget - actualExpenses).toFixed(2));
  const utilizationPercentage =
    annualBudget > 0 ? Number(((actualExpenses / annualBudget) * 100).toFixed(2)) : 0;

  const overview = {
    filters,
    income: {
      totalIncome,
    },
    balance: {
      availableBalance,
      totalIncome,
      totalRecordedExpenses: actualExpenses,
    },
    previousPeriod: prevSpec && prevTotals
      ? {
          label: prevSpec.label,
          hasData: prevTotals.incomeCount > 0 || prevTotals.expenseCount > 0,
          totalIncome: prevTotals.totalIncome,
          totalRecordedExpenses: prevTotals.totalRecordedExpenses,
          incomeChangePercent:
            prevTotals.incomeCount > 0 ? calcPercentChange(totalIncome, prevTotals.totalIncome) : null,
          expenseChangePercent:
            prevTotals.expenseCount > 0
              ? calcPercentChange(actualExpenses, prevTotals.totalRecordedExpenses)
              : null,
        }
      : null,
    maintenance: {
      totalGenerated,
      totalCollected: totalIncome,
      totalOutstanding,
      collectionPercentage,
      paidFamilies: Number(stats.dues.paid_families || 0),
      partiallyPaidFamilies: Number(stats.dues.partial_families || 0),
      unpaidDefaulterFamilies: Number(stats.dues.unpaid_defaulter_families || 0),
    },
    expenses: {
      totalApprovedRequests: Number(stats.expenseRequests.total_approved_requests || 0),
      totalRecordedExpenses: actualExpenses,
      recordedExpenseCount: Number(stats.expenses.recorded_expense_count || 0),
      pendingApprovalCount: Number(stats.pendingRequests?.pending_approval_count || 0),
      pendingApprovalAmount: Number(stats.pendingRequests?.pending_approval_amount || 0),
    },
    society: {
      totalFlats: Number(stats.flats.total_flats || 0),
      occupiedFlats: Number(stats.flats.occupied_flats || 0),
      vacantFlats: Number(stats.flats.vacant_flats || 0),
      activeFamilies: Number(stats.families.active_families || 0),
    },
    budget: {
      annualAllocation: annualBudget,
      actualRecordedExpenses: actualExpenses,
      remainingBudget,
      utilizationPercentage,
    },
    filterOptions: {
      wings: stats.wings || [],
      categories: stats.categories || [],
    },
  };

  setCachedValue(cacheKey, overview, 15000);
  return overview;
}

export async function getMonthlyReport(query) {
  const filters = parseCommonFilters(query);

  const { incomeRows, expenseRows, dueRows } = await getMonthlyIncomeAndExpense(filters);

  const incomeByMonth = new Map(incomeRows.map((r) => [Number(r.month_num), Number(r.maintenance_collected)]));
  const expenseByMonth = new Map(expenseRows.map((r) => [Number(r.month_num), Number(r.recorded_expenses)]));
  const dueByMonth = new Map(
    dueRows.map((r) => [
      Number(r.month_num),
      {
        due: Number(r.maintenance_due || 0),
        outstanding: Number(r.maintenance_outstanding || 0),
      },
    ])
  );

  const months = APRIL_TO_MARCH_MONTHS.map(({ month, label }) => {
    const maintenanceCollected = incomeByMonth.get(month) || 0;
    const totalIncome = maintenanceCollected;
    const recordedExpenses = expenseByMonth.get(month) || 0;
    const netBalance = Number((totalIncome - recordedExpenses).toFixed(2));
    const dueInfo = dueByMonth.get(month) || { due: 0, outstanding: 0 };

    return {
      month,
      monthName: label,
      maintenanceDue: dueInfo.due,
      maintenanceCollected,
      maintenanceOutstanding: dueInfo.outstanding,
      totalIncome,
      recordedExpenses,
      netBalance,
    };
  });

  return {
    filters,
    months,
  };
}

export async function getExpenseAnalytics(query) {
  const filters = parseCommonFilters(query);
  const data = await getExpenseAnalyticsData(filters);
  const totalRecorded = Number(data.totals.total_recorded_expenses || 0);

  const byCategory = data.byCategory.map((c) => {
    const amount = Number(c.total_amount);
    const percentageContribution =
      totalRecorded > 0 ? Number(((amount / totalRecorded) * 100).toFixed(2)) : 0;
    return {
      categoryId: c.category_id,
      categoryName: c.category_name,
      expenseCount: Number(c.expense_count),
      totalAmount: amount,
      percentageContribution,
    };
  });

  const topCategory = byCategory[0] || null;

  return {
    filters,
    expenseCount: Number(data.totals.expense_count || 0),
    totalRecordedExpenses: totalRecorded,
    highestExpenseCategory: topCategory ? topCategory.categoryName : null,
    highestExpenseAmount: topCategory ? topCategory.totalAmount : 0,
    byCategory,
    byVendor: data.byVendor.map((v) => ({
      vendorId: v.vendor_id,
      vendorName: v.vendor_name,
      expenseCount: Number(v.expense_count),
      totalAmount: Number(v.total_amount),
    })),
    byMonth: data.byMonth.map((m) => ({
      year: m.expense_year,
      month: m.expense_month,
      expenseCount: Number(m.expense_count),
      totalAmount: Number(m.total_amount),
    })),
    byFinancialYear: data.byFinancialYear.map((fy) => ({
      financialYear: fy.financial_year,
      expenseCount: Number(fy.expense_count),
      totalAmount: Number(fy.total_amount),
    })),
  };
}

export async function getMaintenanceAnalytics(query) {
  const filters = parseCommonFilters(query);
  const data = await getMaintenanceAnalyticsData(filters);
  const totalGeneratedDues = Number(data.duesSummary.total_generated_dues || 0);
  const totalCollectedPayments = data.totalCollectedPayments;
  const collectionPercentage =
    totalGeneratedDues > 0
      ? Number(((totalCollectedPayments / totalGeneratedDues) * 100).toFixed(2))
      : 0;

  return {
    filters,
    totalGeneratedDues,
    totalCollectedPayments,
    totalOutstanding: Number(data.duesSummary.total_outstanding || 0),
    collectionPercentage,
    totalLateFees: Number(data.duesSummary.total_late_fees || 0),
    statusCounts: {
      paid: Number(data.duesSummary.paid_count || 0),
      partial: Number(data.duesSummary.partial_count || 0),
      pending: Number(data.duesSummary.pending_count || 0),
      overdue: Number(data.duesSummary.overdue_count || 0),
    },
    monthlyCollection: data.monthlyCollection.map((m) => ({
      year: m.payment_year,
      month: m.payment_month,
      paymentCount: Number(m.payment_count),
      totalCollected: Number(m.total_collected),
    })),
    frequentlyLateFamilies: data.lateFamilies.map((f) => ({
      familyId: f.family_id,
      headName: f.head_name,
      wing: f.wing,
      flatNumber: f.flat_number,
      latePaymentCount: Number(f.late_payment_count),
      totalLateFeesPaid: Number(f.total_late_fees_paid),
    })),
  };
}

export async function getBudgetAnalytics(query) {
  const summary = await getBudgetSummary(query);
  const exceedingCategories = summary.categoryBudgets.filter(
    (b) => b.actualRecordedExpenses > b.allocatedAmount
  );

  return {
    ...summary,
    exceedingCategories,
  };
}

export async function getRecentTransactions(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const filters = parseCommonFilters(query);
  const type =
    typeof query.type === 'string' && query.type.trim() !== ''
      ? query.type.trim().toUpperCase()
      : 'ALL';

  const { rows, total } = await getRecentTransactionsData({
    page,
    limit,
    ...filters,
    type,
  });

  return {
    transactions: rows.map((r) => ({
      transactionType: r.transaction_type,
      sourceId: r.source_id,
      transactionDate: r.transaction_date,
      amount: Number(r.amount),
      paymentMode: r.payment_mode,
      reference: r.reference,
      description: r.description,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
