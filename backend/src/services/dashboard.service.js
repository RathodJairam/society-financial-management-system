import {
  getExpenseAnalyticsData,
  getMaintenanceAnalyticsData,
  getMonthlyIncomeAndExpense,
  getOverviewStats,
  getRecentTransactionsData,
} from '../models/dashboard.model.js';
import { getBudgetSummary } from './budget.service.js';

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

export async function getDashboardOverview(query) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;

  const stats = await getOverviewStats(financialYear);

  const annualBudget = Number(stats.budget.total_annual_budget || 0);
  const actualExpenses = Number(stats.expenses.total_recorded_expenses || 0);
  const remainingBudget = Number((annualBudget - actualExpenses).toFixed(2));
  const utilizationPercentage =
    annualBudget > 0 ? Number(((actualExpenses / annualBudget) * 100).toFixed(2)) : 0;

  return {
    filters: { financialYear },
    maintenance: {
      totalGenerated: Number(stats.dues.total_generated || 0),
      totalCollected: Number(stats.payments.total_collected || 0),
      totalOutstanding: Number(stats.dues.total_outstanding || 0),
      paidFamilies: Number(stats.dues.paid_families || 0),
      partiallyPaidFamilies: Number(stats.dues.partial_families || 0),
      unpaidDefaulterFamilies: Number(stats.dues.unpaid_defaulter_families || 0),
    },
    expenses: {
      totalApprovedRequests: Number(stats.expenseRequests.total_approved_requests || 0),
      totalRecordedExpenses: actualExpenses,
      recordedExpenseCount: Number(stats.expenses.recorded_expense_count || 0),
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
  };
}

export async function getMonthlyReport(query) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const startDate = query.startDate ? String(query.startDate) : null;
  const endDate = query.endDate ? String(query.endDate) : null;

  const { incomeRows, expenseRows } = await getMonthlyIncomeAndExpense({
    financialYear,
    startDate,
    endDate,
  });

  const incomeByMonth = new Map(incomeRows.map((r) => [Number(r.month_num), Number(r.maintenance_collected)]));
  const expenseByMonth = new Map(expenseRows.map((r) => [Number(r.month_num), Number(r.recorded_expenses)]));

  const months = APRIL_TO_MARCH_MONTHS.map(({ month, label }) => {
    const maintenanceCollected = incomeByMonth.get(month) || 0;
    const totalIncome = maintenanceCollected;
    const recordedExpenses = expenseByMonth.get(month) || 0;
    const netBalance = Number((totalIncome - recordedExpenses).toFixed(2));

    return {
      month,
      monthName: label,
      maintenanceCollected,
      totalIncome,
      recordedExpenses,
      netBalance,
    };
  });

  return {
    filters: { financialYear, startDate, endDate },
    months,
  };
}

export async function getExpenseAnalytics(query) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const startDate = query.startDate ? String(query.startDate) : null;
  const endDate = query.endDate ? String(query.endDate) : null;

  const data = await getExpenseAnalyticsData({ financialYear, startDate, endDate });

  const byCategory = data.byCategory.map((c) => ({
    categoryId: c.category_id,
    categoryName: c.category_name,
    expenseCount: Number(c.expense_count),
    totalAmount: Number(c.total_amount),
  }));

  const topCategory = byCategory[0] || null;

  return {
    filters: { financialYear, startDate, endDate },
    expenseCount: Number(data.totals.expense_count || 0),
    totalRecordedExpenses: Number(data.totals.total_recorded_expenses || 0),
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
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;

  const data = await getMaintenanceAnalyticsData({ financialYear });

  return {
    filters: { financialYear },
    totalGeneratedDues: Number(data.duesSummary.total_generated_dues || 0),
    totalCollectedPayments: data.totalCollectedPayments,
    totalOutstanding: Number(data.duesSummary.total_outstanding || 0),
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

  const { rows, total } = await getRecentTransactionsData({ page, limit });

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
