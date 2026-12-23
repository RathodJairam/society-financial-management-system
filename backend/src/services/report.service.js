import { createAuditLog } from '../models/audit.model.js';
import {
  getExpenseReportRows,
  getIncomeReportRows,
  getMaintenanceDueReportRows,
  getYearlyFinancialAggregates,
} from '../models/report.model.js';
import {
  getBudgetAnalytics,
  getDashboardOverview,
  getExpenseAnalytics,
  getMonthlyReport,
} from './dashboard.service.js';

function computeGrowthPercent(current, previous) {
  if (previous === null || previous === undefined || previous === 0) {
    return null;
  }
  return Number((((current - previous) / previous) * 100).toFixed(2));
}

export async function getYearlyComparison(query) {
  const limit = Math.min(6, Math.max(1, Number(query.limit) || 6));

  const requestedYears =
    typeof query.financialYears === 'string' && query.financialYears.trim() !== ''
      ? [...new Set(query.financialYears.split(',').map((s) => s.trim()).filter(Boolean))].sort()
      : null;

  const { maintenanceRows, expenseRows } = await getYearlyFinancialAggregates(requestedYears);

  const maintMap = new Map(
    maintenanceRows.map((r) => [r.financial_year, Number(r.total_maintenance_collected)])
  );
  const expMap = new Map(
    expenseRows.map((r) => [r.financial_year, Number(r.total_recorded_expenses)])
  );

  let years = requestedYears
    ? requestedYears
    : [...new Set([...maintMap.keys(), ...expMap.keys()])].sort();

  // Keep up to the most recent `limit` (max 6) financial years in chronological order
  if (years.length > limit) {
    years = years.slice(years.length - limit);
  }

  const comparison = years.map((fy, index) => {
    const totalMaintenanceCollected = maintMap.get(fy) || 0;
    const totalRecordedExpenses = expMap.get(fy) || 0;
    const netBalance = Number((totalMaintenanceCollected - totalRecordedExpenses).toFixed(2));

    let expenseGrowthPercent = null;
    let maintenanceGrowthPercent = null;

    if (index > 0) {
      const prevFy = years[index - 1];
      const prevExpenses = expMap.get(prevFy) || 0;
      const prevMaint = maintMap.get(prevFy) || 0;
      expenseGrowthPercent = computeGrowthPercent(totalRecordedExpenses, prevExpenses);
      maintenanceGrowthPercent = computeGrowthPercent(totalMaintenanceCollected, prevMaint);
    }

    return {
      financialYear: fy,
      totalMaintenanceCollected,
      totalRecordedExpenses,
      netBalance,
      expenseGrowthPercent,
      maintenanceGrowthPercent,
    };
  });

  return {
    limit,
    yearsCount: comparison.length,
    comparison,
  };
}

function normalizeFilters(query = {}) {
  return {
    financialYear:
      typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
        ? query.financialYear.trim()
        : null,
    startDate: query.startDate ? String(query.startDate).trim() : null,
    endDate: query.endDate ? String(query.endDate).trim() : null,
    month: query.month ? Number(query.month) : null,
    categoryId: query.categoryId ? Number(query.categoryId) : null,
    wing: typeof query.wing === 'string' && query.wing.trim() !== '' ? query.wing.trim() : null,
    paymentStatus:
      typeof query.paymentStatus === 'string' && query.paymentStatus.trim() !== ''
        ? query.paymentStatus.trim().toUpperCase()
        : null,
  };
}

export async function getStructuredReport({ query = {}, forExport = false } = {}) {
  const reportType = query.reportType ? String(query.reportType).toUpperCase() : 'SUMMARY';
  const filters = normalizeFilters(query);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = forExport ? 2000 : Math.min(100, Math.max(1, Number(query.limit) || 25));
  const offset = forExport ? 0 : (page - 1) * limit;

  const [overview, monthly, expenseAnalytics, budgetAnalytics, yearly] = await Promise.all([
    getDashboardOverview(filters),
    getMonthlyReport(filters),
    getExpenseAnalytics(filters),
    getBudgetAnalytics({ financialYear: filters.financialYear }),
    getYearlyComparison({ limit: 6 }),
  ]);

  const summary = {
    totalIncome: overview.income?.totalIncome ?? 0,
    totalExpenses: overview.expenses?.totalRecordedExpenses ?? 0,
    availableBalance: overview.balance?.availableBalance ?? 0,
    maintenanceGenerated: overview.maintenance?.totalGenerated ?? 0,
    maintenanceCollected: overview.maintenance?.totalCollected ?? 0,
    maintenanceOutstanding: overview.maintenance?.totalOutstanding ?? 0,
    collectionPercentage: overview.maintenance?.collectionPercentage ?? 0,
    pendingApprovalCount: overview.expenses?.pendingApprovalCount ?? 0,
    pendingApprovalAmount: overview.expenses?.pendingApprovalAmount ?? 0,
  };

  let rows = [];
  let totalRows = 0;
  let incomeRows = [];
  let expenseRows = [];
  let maintenanceRows = [];

  if (forExport || reportType === 'INCOME') {
    const inc = await getIncomeReportRows(filters, { limit, offset });
    incomeRows = inc.rows.map((r) => ({
      id: Number(r.id),
      paymentDate: r.payment_date,
      amountPaid: Number(r.amount_paid),
      paymentMode: r.payment_mode,
      referenceNumber: r.reference_number,
      billingYear: Number(r.billing_year),
      billingMonth: Number(r.billing_month),
      financialYear: r.financial_year,
      wing: r.wing,
      flatNumber: r.flat_number,
      headName: r.head_name,
    }));
    if (reportType === 'INCOME') {
      rows = incomeRows;
      totalRows = inc.total;
    }
  }

  if (forExport || reportType === 'EXPENSE') {
    const exp = await getExpenseReportRows(filters, { limit, offset });
    expenseRows = exp.rows.map((r) => ({
      id: Number(r.id),
      paymentDate: r.payment_date,
      amountPaid: Number(r.amount_paid),
      paymentMode: r.payment_mode,
      paymentReference: r.payment_reference,
      financialYear: r.financial_year,
      requestNumber: r.request_number,
      title: r.title,
      requestStatus: r.request_status,
      categoryName: r.category_name,
      vendorName: r.vendor_name,
    }));
    if (reportType === 'EXPENSE') {
      rows = expenseRows;
      totalRows = exp.total;
    }
  }

  if (
    forExport ||
    reportType === 'MAINTENANCE_COLLECTION' ||
    reportType === 'OUTSTANDING_PAYMENTS'
  ) {
    const maint = await getMaintenanceDueReportRows(filters, {
      outstandingOnly: reportType === 'OUTSTANDING_PAYMENTS',
      limit,
      offset,
    });
    maintenanceRows = maint.rows.map((r) => ({
      id: Number(r.id),
      billingYear: Number(r.billing_year),
      billingMonth: Number(r.billing_month),
      financialYear: r.financial_year,
      dueDate: r.due_date,
      baseAmount: Number(r.base_amount),
      lateFee: Number(r.late_fee),
      totalDue: Number(r.total_due),
      paidAmount: Number(r.paid_amount),
      outstandingAmount: Number(r.outstanding_amount),
      status: r.status,
      wing: r.wing,
      flatNumber: r.flat_number,
      headName: r.head_name,
    }));
    if (reportType === 'MAINTENANCE_COLLECTION' || reportType === 'OUTSTANDING_PAYMENTS') {
      rows = maintenanceRows;
      totalRows = maint.total;
    }
  }

  const budgets = [
    ...(budgetAnalytics.annualBudget ? [{ ...budgetAnalytics.annualBudget, categoryName: 'Annual Society Budget' }] : []),
    ...(budgetAnalytics.categoryBudgets || []),
  ];

  const periodLabel =
    filters.startDate && filters.endDate
      ? `${filters.startDate} to ${filters.endDate}`
      : filters.financialYear
        ? `FY ${filters.financialYear}`
        : 'All Financial Years';

  return {
    reportType,
    periodLabel,
    filters,
    summary,
    months: monthly.months || [],
    categories: expenseAnalytics.byCategory || [],
    budgets,
    yearlyComparison: yearly.comparison || [],
    rows,
    incomeRows,
    expenseRows,
    maintenanceRows,
    pagination: {
      page,
      limit,
      total: totalRows,
      totalPages: Math.ceil(totalRows / limit) || 1,
    },
  };
}

export async function recordReportExportAudit({ userId, format, reportType, periodLabel, ipAddress }) {
  await createAuditLog({
    userId,
    action: format === 'PDF' ? 'EXPORT_REPORT_PDF' : 'EXPORT_REPORT_EXCEL',
    entityType: 'reports',
    entityId: 0,
    oldValues: null,
    newValues: { reportType, periodLabel, format },
    ipAddress,
  });
}
