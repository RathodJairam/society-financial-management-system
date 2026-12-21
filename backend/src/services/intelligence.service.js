import {
  getActiveExpectedMonthlyDue,
  getAllExpensesForAnomalyAnalysis,
  getBudgetsForFy,
  getCategoryExpensesForFy,
  getMaintenancePaymentPeriodStats,
  getMaintenancePeriodAggregates,
  getMonthlyExpensesForFy,
  getYearlyExpenseTotals,
} from '../models/intelligence.model.js';
import { callAiAnomalies, callAiMaintenanceForecast } from './aiClient.service.js';
import { getFinancialYear } from '../utils/financialYear.js';

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function round3(n) {
  return Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
}

export function getCurrentFinancialYear(now = new Date()) {
  return getFinancialYear(now.getFullYear(), now.getMonth() + 1);
}

/**
 * Computes elapsed months (0..12) within an April–March financial year as of `referenceDate`.
 */
export function computeFyElapsedMonths(financialYear, referenceDate = new Date()) {
  const [startYearStr, endYearStr] = String(financialYear).split('-');
  const startYear = Number(startYearStr);
  const endYear = Number(endYearStr);

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;

  if (refYear < startYear || (refYear === startYear && refMonth < 4)) {
    return 0;
  }
  if (refYear > endYear || (refYear === endYear && refMonth > 3)) {
    return 12;
  }
  return refMonth >= 4 ? refMonth - 3 : refMonth + 9;
}

/**
 * Determines whether recorded expense month coverage is adequate for annual projection.
 * Requires at least 3 recorded months AND at least 50% of elapsed months to have recorded data.
 */
export function hasAdequateCoverage(elapsedMonths, recordedMonths) {
  if (elapsedMonths <= 0 || recordedMonths <= 0) return false;
  const minRequired = Math.min(elapsedMonths, Math.max(3, Math.ceil(elapsedMonths * 0.5)));
  return recordedMonths >= minRequired;
}

/**
 * Evaluates a single budget item against actual spending and recorded-month coverage.
 * Never treats missing months as zero expenditure.
 */
export function evaluateBudgetItem({
  categoryId,
  categoryName,
  allocatedAmount,
  spentAmount,
  elapsedMonths,
  recordedMonths = 0,
  confirmedZeroMonths = 0,
}) {
  const allocated = round2(allocatedAmount);
  const spent = round2(spentAmount);
  const remaining = round2(allocated - spent);
  const effectiveObservedMonths = recordedMonths + confirmedZeroMonths;
  const missingMonths = Math.max(0, elapsedMonths - effectiveObservedMonths);
  const adequateCoverage = hasAdequateCoverage(elapsedMonths, effectiveObservedMonths);

  const consumedPercent = allocated > 0 ? round2((spent / allocated) * 100) : null;
  let projectedYearEnd = null;
  let paceRatio = null;
  let riskStatus = 'INSUFFICIENT_DATA';
  let explanation = '';

  if (spent > allocated) {
    // Observed overspending is a fact regardless of missing months
    riskStatus = 'EXCEEDED';
    if (adequateCoverage && allocated > 0) {
      paceRatio = round3((spent / allocated) / (effectiveObservedMonths / 12));
      projectedYearEnd = round2((spent / effectiveObservedMonths) * 12);
    }
    explanation = `Actual recorded spending (₹${spent.toLocaleString('en-IN')}) has exceeded the approved budget (₹${allocated.toLocaleString('en-IN')}) by ₹${round2(spent - allocated).toLocaleString('en-IN')}.`;
  } else if (elapsedMonths === 0) {
    riskStatus = 'INSUFFICIENT_DATA';
    explanation = 'Financial year has not started yet (0 elapsed months); projection is unavailable.';
  } else if (!adequateCoverage) {
    riskStatus = 'INSUFFICIENT_DATA';
    explanation = `Only ${recordedMonths} of ${elapsedMonths} elapsed month(s) have recorded expenses (${missingMonths} missing/unknown, ${confirmedZeroMonths} confirmed zero). Missing months are not treated as ₹0, so annual projection and pace risk are unavailable.`;
  } else if (allocated === 0) {
    riskStatus = 'ON_TRACK';
    projectedYearEnd = 0;
    explanation = `Approved budget is ₹0 and ₹0 spent across ${effectiveObservedMonths} observed month(s).`;
  } else {
    const observedRatio = effectiveObservedMonths / 12;
    paceRatio = round3((spent / allocated) / observedRatio);
    projectedYearEnd = round2((spent / effectiveObservedMonths) * 12);

    if (paceRatio > 1.05) {
      riskStatus = 'AT_RISK';
      explanation = `Consumed ${consumedPercent}% of budget across ${effectiveObservedMonths} observed month(s) (pace ratio ${paceRatio} > 1.05); projected 12-month run-rate is ₹${projectedYearEnd.toLocaleString('en-IN')}.`;
    } else if (paceRatio >= 0.9) {
      riskStatus = 'WATCH';
      explanation = `Consumed ${consumedPercent}% of budget across ${effectiveObservedMonths} observed month(s) (pace ratio ${paceRatio} between 0.90 and 1.05); monitor closely.`;
    } else {
      riskStatus = 'ON_TRACK';
      explanation = `Consumed ${consumedPercent}% of budget across ${effectiveObservedMonths} observed month(s) (pace ratio ${paceRatio} < 0.90); spending is within pace.`;
    }
  }

  return {
    categoryId: categoryId === null ? null : Number(categoryId),
    categoryName: categoryName || 'Annual Society Budget',
    allocatedAmount: allocated,
    spentAmount: spent,
    remainingAmount: remaining,
    consumedPercent,
    elapsedMonths,
    recordedMonths,
    confirmedZeroMonths,
    missingMonths,
    adequateCoverage,
    projectedYearEnd,
    paceRatio,
    riskStatus,
    explanation,
    evidence: {
      allocatedAmount: allocated,
      spentAmount: spent,
      remainingAmount: remaining,
      elapsedMonths,
      recordedMonths,
      confirmedZeroMonths,
      missingMonths,
      totalFyMonths: 12,
      consumedPercent,
      paceRatio,
      projectedYearEnd,
    },
  };
}

export async function getBudgetRiskAnalysis(
  financialYear = getCurrentFinancialYear(),
  referenceDate = new Date(),
  deps = {}
) {
  const fetchBudgets = deps.getBudgetsForFy || getBudgetsForFy;
  const fetchCategoryExpenses = deps.getCategoryExpensesForFy || getCategoryExpensesForFy;
  const fetchMonthlyExpenses = deps.getMonthlyExpensesForFy || getMonthlyExpensesForFy;

  const [budgets, categoryExpenses, monthlyExpenses] = await Promise.all([
    fetchBudgets(financialYear),
    fetchCategoryExpenses(financialYear),
    fetchMonthlyExpenses(financialYear),
  ]);

  const elapsedMonths = computeFyElapsedMonths(financialYear, referenceDate);
  const societyRecordedMonths = monthlyExpenses.length;
  // The `expenses` schema stores only recorded expenses; absence of rows cannot prove ₹0 spend.
  const confirmedZeroMonths = 0;

  const catMap = new Map(
    categoryExpenses.map((c) => [
      Number(c.category_id),
      { spentAmount: Number(c.spent_amount), activeMonths: Number(c.active_months || 0) },
    ])
  );
  const totalActualSpent = round2(
    categoryExpenses.reduce((sum, c) => sum + Number(c.spent_amount), 0)
  );

  const annualBudgetRow = budgets.find((b) => b.category_id === null) || null;
  const categoryBudgetRows = budgets.filter((b) => b.category_id !== null);

  const categories = categoryBudgetRows.map((b) => {
    const catStats = catMap.get(Number(b.category_id)) || { spentAmount: 0, activeMonths: 0 };
    return evaluateBudgetItem({
      categoryId: b.category_id,
      categoryName: b.category_name,
      allocatedAmount: b.allocated_amount,
      spentAmount: catStats.spentAmount,
      elapsedMonths,
      recordedMonths: catStats.activeMonths,
      confirmedZeroMonths,
    });
  });

  const totalAllocated = annualBudgetRow
    ? round2(annualBudgetRow.allocated_amount)
    : round2(categories.reduce((sum, c) => sum + c.allocatedAmount, 0));

  const overall = evaluateBudgetItem({
    categoryId: null,
    categoryName: annualBudgetRow ? 'Annual Society Budget' : 'Combined Category Budgets',
    allocatedAmount: totalAllocated,
    spentAmount: totalActualSpent,
    elapsedMonths,
    recordedMonths: societyRecordedMonths,
    confirmedZeroMonths,
  });

  const summaryCounts = {
    totalEvaluated: categories.length,
    onTrack: categories.filter((c) => c.riskStatus === 'ON_TRACK').length,
    watch: categories.filter((c) => c.riskStatus === 'WATCH').length,
    atRisk: categories.filter((c) => c.riskStatus === 'AT_RISK').length,
    exceeded: categories.filter((c) => c.riskStatus === 'EXCEEDED').length,
    insufficientData: categories.filter((c) => c.riskStatus === 'INSUFFICIENT_DATA').length,
  };

  return {
    financialYear,
    elapsedMonths,
    recordedMonths: societyRecordedMonths,
    confirmedZeroMonths,
    missingMonths: Math.max(0, elapsedMonths - societyRecordedMonths),
    hasBudgets: budgets.length > 0,
    overall,
    summaryCounts,
    categories,
  };
}

function formatPeriod(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export async function getFinancialTrendsAnalysis(
  financialYear = getCurrentFinancialYear(),
  deps = {}
) {
  const fetchMonthly = deps.getMonthlyExpensesForFy || getMonthlyExpensesForFy;
  const fetchYearly = deps.getYearlyExpenseTotals || getYearlyExpenseTotals;
  const fetchCats = deps.getCategoryExpensesForFy || getCategoryExpensesForFy;

  const [monthlyRows, yearlyRows, categoryRows] = await Promise.all([
    fetchMonthly(financialYear),
    fetchYearly(),
    fetchCats(financialYear),
  ]);

  const monthlySeries = monthlyRows.map((r) => ({
    year: Number(r.expense_year),
    month: Number(r.expense_month),
    period: formatPeriod(Number(r.expense_year), Number(r.expense_month)),
    transactionCount: Number(r.transaction_count),
    totalAmount: round2(r.total_amount),
  }));

  const yearlyComparison = yearlyRows.map((r, idx) => {
    const amount = round2(r.total_amount);
    const recMonths = Number(r.recorded_months);
    const prevRow = idx > 0 ? yearlyRows[idx - 1] : null;
    const prevAmount = prevRow ? round2(prevRow.total_amount) : null;
    const prevMonths = prevRow ? Number(prevRow.recorded_months) : null;

    // YoY comparison is only valid when both FYs have >= 6 recorded months and comparable coverage (diff <= 2)
    const isComparable =
      prevRow !== null &&
      recMonths >= 6 &&
      prevMonths >= 6 &&
      Math.abs(recMonths - prevMonths) <= 2;

    const yoyChangeAmount = isComparable ? round2(amount - prevAmount) : null;
    const yoyChangePercent =
      isComparable && prevAmount > 0 ? round2(((amount - prevAmount) / prevAmount) * 100) : null;

    let comparabilityNote = null;
    if (prevRow && !isComparable) {
      comparabilityNote = `Not comparable with ${prevRow.financial_year} (${recMonths} vs ${prevMonths} recorded month(s); both require >= 6 comparable months).`;
    }

    return {
      financialYear: r.financial_year,
      transactionCount: Number(r.transaction_count),
      recordedMonths: recMonths,
      totalAmount: amount,
      isComparable,
      yoyChangeAmount,
      yoyChangePercent,
      comparabilityNote,
    };
  });

  let monthlyTrendDirection = 'INSUFFICIENT_DATA';
  let monthlyTrendNote = `Only ${monthlySeries.length} recorded month(s) in FY ${financialYear}; at least 2 recorded months are required to measure a monthly trend.`;

  if (monthlySeries.length >= 2) {
    const first = monthlySeries[0].totalAmount;
    const last = monthlySeries[monthlySeries.length - 1].totalAmount;
    const diff = round2(last - first);
    const pct = first > 0 ? round2((diff / first) * 100) : null;
    if (pct !== null && pct > 5) monthlyTrendDirection = 'INCREASING';
    else if (pct !== null && pct < -5) monthlyTrendDirection = 'DECREASING';
    else monthlyTrendDirection = 'STABLE';
    monthlyTrendNote = `Recorded spending changed from ₹${first.toLocaleString('en-IN')} (${monthlySeries[0].period}) to ₹${last.toLocaleString('en-IN')} (${monthlySeries[monthlySeries.length - 1].period}).`;
  }

  let yoyTrendDirection = 'INSUFFICIENT_DATA';
  let yoyTrendNote = 'Insufficient comparable multi-year monthly coverage for YoY trend direction.';
  const latestYoy = yearlyComparison[yearlyComparison.length - 1] || null;
  if (latestYoy?.isComparable && latestYoy.yoyChangePercent !== null) {
    if (latestYoy.yoyChangePercent > 5) yoyTrendDirection = 'INCREASING';
    else if (latestYoy.yoyChangePercent < -5) yoyTrendDirection = 'DECREASING';
    else yoyTrendDirection = 'STABLE';
    yoyTrendNote = `Comparable YoY change in ${latestYoy.financialYear}: ${latestYoy.yoyChangePercent}% across ${latestYoy.recordedMonths} recorded months.`;
  } else if (latestYoy?.comparabilityNote) {
    yoyTrendNote = latestYoy.comparabilityNote;
  }

  const totalFySpend = round2(categoryRows.reduce((s, c) => s + Number(c.spent_amount), 0));
  const categoryBreakdown = categoryRows.map((c) => {
    const spent = round2(c.spent_amount);
    return {
      categoryId: Number(c.category_id),
      categoryName: c.category_name,
      transactionCount: Number(c.transaction_count),
      activeMonths: Number(c.active_months),
      spentAmount: spent,
      sharePercent: totalFySpend > 0 ? round2((spent / totalFySpend) * 100) : 0,
    };
  });

  const warnings = [];
  if (monthlySeries.length < 3) {
    warnings.push(
      `FY ${financialYear} has only ${monthlySeries.length} recorded month(s); missing months are not interpolated as zero.`
    );
  }
  if (yoyTrendDirection === 'INSUFFICIENT_DATA') {
    warnings.push(yoyTrendNote);
  }

  return {
    financialYear,
    recordedMonthsInFy: monthlySeries.length,
    missingMonthsInFy: Math.max(0, 12 - monthlySeries.length),
    monthlyTrendDirection,
    monthlyTrendNote,
    yoyTrendDirection,
    yoyTrendNote,
    monthlySeries,
    yearlyComparison,
    categoryBreakdown,
    warnings,
  };
}

export async function getRuleBasedFinancialSummary(
  financialYear = getCurrentFinancialYear(),
  referenceDate = new Date(),
  deps = {}
) {
  const [budgetRisk, trends] = await Promise.all([
    getBudgetRiskAnalysis(financialYear, referenceDate, deps),
    getFinancialTrendsAnalysis(financialYear, deps),
  ]);

  const insights = [];

  // 1. Highest spending category in FY
  const topCategory = trends.categoryBreakdown.find((c) => c.spentAmount > 0) || null;
  if (topCategory) {
    insights.push({
      id: 'highest-spending-category',
      title: 'Highest Spending Category',
      severity: 'info',
      message: `${topCategory.categoryName} is the largest expense category in FY ${financialYear} with ₹${topCategory.spentAmount.toLocaleString('en-IN')} (${topCategory.sharePercent}% of recorded FY spend).`,
      evidence: {
        categoryName: topCategory.categoryName,
        spentAmount: topCategory.spentAmount,
        sharePercent: topCategory.sharePercent,
        transactionCount: topCategory.transactionCount,
      },
    });
  } else {
    insights.push({
      id: 'no-fy-expenses',
      title: 'No Recorded Expenses',
      severity: 'info',
      message: `No recorded expenses exist yet for FY ${financialYear}.`,
      evidence: { financialYear, recordedMonthsInFy: 0 },
    });
  }

  // 2. Budget risk & remaining budget
  if (budgetRisk.hasBudgets) {
    const flagged = budgetRisk.categories.filter(
      (c) => c.riskStatus === 'AT_RISK' || c.riskStatus === 'EXCEEDED' || c.riskStatus === 'WATCH'
    );
    if (flagged.length > 0) {
      insights.push({
        id: 'budget-risk-categories',
        title: 'Categories Requiring Budget Attention',
        severity: flagged.some((c) => c.riskStatus === 'EXCEEDED' || c.riskStatus === 'AT_RISK')
          ? 'warning'
          : 'info',
        message: `${flagged.length} category budget(s) are flagged (${flagged.map((c) => `${c.categoryName}: ${c.riskStatus}`).join(', ')}).`,
        evidence: {
          flaggedCount: flagged.length,
          categories: flagged.map((c) => ({
            categoryName: c.categoryName,
            riskStatus: c.riskStatus,
            consumedPercent: c.consumedPercent,
            paceRatio: c.paceRatio,
          })),
        },
      });
    } else if (budgetRisk.summaryCounts.insufficientData === budgetRisk.categories.length) {
      insights.push({
        id: 'budget-projection-insufficient',
        title: 'Budget Pace Projection Unavailable',
        severity: 'warning',
        message: `Annual budget projections are marked INSUFFICIENT_DATA because recorded monthly coverage (${budgetRisk.recordedMonths}/${budgetRisk.elapsedMonths} elapsed months) is too sparse to project reliably without assuming missing months are ₹0.`,
        evidence: {
          elapsedMonths: budgetRisk.elapsedMonths,
          recordedMonths: budgetRisk.recordedMonths,
          missingMonths: budgetRisk.missingMonths,
          confirmedZeroMonths: budgetRisk.confirmedZeroMonths,
        },
      });
    } else {
      insights.push({
        id: 'budget-on-track',
        title: 'Category Budgets Within Pace',
        severity: 'info',
        message: `All ${budgetRisk.categories.length} budgeted categories with adequate coverage are within expected FY ${financialYear} pace.`,
        evidence: {
          evaluatedCategories: budgetRisk.categories.length,
          elapsedMonths: budgetRisk.elapsedMonths,
          recordedMonths: budgetRisk.recordedMonths,
        },
      });
    }

    insights.push({
      id: 'remaining-budget',
      title: 'Remaining Budget Overview',
      severity: budgetRisk.overall.remainingAmount < 0 ? 'critical' : 'info',
      message: `₹${budgetRisk.overall.remainingAmount.toLocaleString('en-IN')} remains out of ₹${budgetRisk.overall.allocatedAmount.toLocaleString('en-IN')} total allocated budget for FY ${financialYear} (${budgetRisk.overall.consumedPercent ?? 0}% consumed).`,
      evidence: {
        allocatedAmount: budgetRisk.overall.allocatedAmount,
        spentAmount: budgetRisk.overall.spentAmount,
        remainingAmount: budgetRisk.overall.remainingAmount,
        consumedPercent: budgetRisk.overall.consumedPercent,
      },
    });
  } else {
    insights.push({
      id: 'no-budgets',
      title: 'No Budgets Configured',
      severity: 'warning',
      message: `No budgets are configured for FY ${financialYear}, so budget overrun risk cannot be evaluated.`,
      evidence: { financialYear, budgetCount: 0 },
    });
  }

  // 3. YoY spending change (only claim increase/decrease when comparable)
  const latestYoy = trends.yearlyComparison[trends.yearlyComparison.length - 1] || null;
  if (latestYoy?.isComparable && latestYoy.yoyChangePercent !== null) {
    const dirWord = latestYoy.yoyChangeAmount >= 0 ? 'increased' : 'decreased';
    insights.push({
      id: 'yoy-spending-change',
      title: 'Year-over-Year Expense Change',
      severity: 'info',
      message: `Recorded expenses in ${latestYoy.financialYear} ${dirWord} by ${Math.abs(latestYoy.yoyChangePercent)}% (₹${Math.abs(latestYoy.yoyChangeAmount).toLocaleString('en-IN')}) compared with the prior financial year.`,
      evidence: {
        financialYear: latestYoy.financialYear,
        totalAmount: latestYoy.totalAmount,
        recordedMonths: latestYoy.recordedMonths,
        yoyChangeAmount: latestYoy.yoyChangeAmount,
        yoyChangePercent: latestYoy.yoyChangePercent,
      },
    });
  } else if (latestYoy) {
    insights.push({
      id: 'yoy-insufficient-coverage',
      title: 'Year-over-Year Comparison Unavailable',
      severity: 'warning',
      message: trends.yoyTrendNote,
      evidence: {
        financialYear: latestYoy.financialYear,
        recordedMonths: latestYoy.recordedMonths,
        totalAmount: latestYoy.totalAmount,
        isComparable: false,
      },
    });
  }

  // 4. Data sufficiency / missing months warning
  if (trends.recordedMonthsInFy < 6) {
    insights.push({
      id: 'data-sufficiency-warning',
      title: 'Limited Monthly Coverage',
      severity: 'warning',
      message: `Only ${trends.recordedMonthsInFy} month(s) have recorded expenses in FY ${financialYear} (${budgetRisk.missingMonths} elapsed month(s) have missing/unknown data). Missing months are not treated as zero spend.`,
      evidence: {
        elapsedMonths: budgetRisk.elapsedMonths,
        recordedMonthsInFy: trends.recordedMonthsInFy,
        missingMonthsElapsed: budgetRisk.missingMonths,
        confirmedZeroMonths: budgetRisk.confirmedZeroMonths,
      },
    });
  }

  return {
    financialYear,
    engine: 'RULE_BASED_DETERMINISTIC_V1',
    generatedAt: new Date().toISOString(),
    insights,
  };
}

/**
 * Fetches actual recorded expenses and delegates statistical anomaly detection to FastAPI.
 */
export async function getExpenseAnomalyAnalysis(
  financialYear = getCurrentFinancialYear(),
  deps = {}
) {
  const fetchExpenses = deps.getAllExpensesForAnomalyAnalysis || getAllExpensesForAnomalyAnalysis;
  const invokeAnomalies = deps.callAiAnomalies || callAiAnomalies;

  const rawRows = await fetchExpenses();
  const payloadExpenses = rawRows.map((r) => ({
    expense_id: Number(r.expense_id),
    category_id: Number(r.category_id),
    category_name: r.category_name,
    amount_paid: Number(r.amount_paid),
    payment_date: String(r.payment_date),
    financial_year: String(r.financial_year),
    is_recurring: Boolean(r.is_recurring),
  }));

  const aiResult = await invokeAnomalies({
    expenses: payloadExpenses,
    targetFinancialYear: financialYear,
    dataSource: 'ACTUAL',
  });

  return {
    financialYear,
    dataSource: aiResult.data_source,
    totalHistoricalAnalyzed: aiResult.total_historical_analyzed,
    totalInTargetFy: aiResult.total_in_target_fy,
    anomaliesCount: aiResult.anomalies_count,
    overallSufficiency: aiResult.overall_sufficiency,
    anomalies: (aiResult.anomalies || []).map((a) => ({
      expenseId: a.expense_id,
      categoryId: a.category_id,
      categoryName: a.category_name,
      paymentDate: a.payment_date,
      financialYear: a.financial_year,
      isRecurring: a.is_recurring,
      expenseAmount: a.expense_amount,
      medianAmount: a.median_amount,
      madAmount: a.mad_amount,
      modifiedZScore: a.modified_z_score,
      detectionMethod: a.detection_method,
      severity: a.severity,
      confidenceLevel: a.confidence_level,
      explanation: a.explanation,
      recommendedAction: a.recommended_action,
      evidence: a.evidence,
    })),
    categorySummaries: (aiResult.category_summaries || []).map((c) => ({
      categoryId: c.category_id,
      categoryName: c.category_name,
      comparisonGroup: c.comparison_group,
      observationsCount: c.observations_count,
      sufficiencyStatus: c.sufficiency_status,
      confidenceLevel: c.confidence_level,
      medianAmount: c.median_amount,
      madAmount: c.mad_amount,
      anomaliesDetected: c.anomalies_detected,
      note: c.note,
    })),
    warnings: aiResult.warnings || [],
    limitations: aiResult.limitations || [],
  };
}

/**
 * Aggregates anonymized maintenance dues/payments by billing period and delegates forecasting to FastAPI.
 */
export async function getMaintenanceCollectionForecast(
  financialYear = getCurrentFinancialYear(),
  referenceDate = new Date(),
  deps = {}
) {
  const fetchDues = deps.getMaintenancePeriodAggregates || getMaintenancePeriodAggregates;
  const fetchPayStats = deps.getMaintenancePaymentPeriodStats || getMaintenancePaymentPeriodStats;
  const fetchExpectedDue = deps.getActiveExpectedMonthlyDue || getActiveExpectedMonthlyDue;
  const invokeForecast = deps.callAiMaintenanceForecast || callAiMaintenanceForecast;

  const [dueRows, payRows, expectedMonthlyDue] = await Promise.all([
    fetchDues(financialYear),
    fetchPayStats(financialYear),
    fetchExpectedDue(),
  ]);

  const payMap = new Map(
    payRows.map((p) => [`${p.billing_year}-${p.billing_month}`, p])
  );

  const todayStr = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}-${String(referenceDate.getDate()).padStart(2, '0')}`;
  const elapsedMonths = computeFyElapsedMonths(financialYear, referenceDate);
  const missingPeriodsCount = Math.max(0, elapsedMonths - dueRows.length);

  const periods = dueRows.map((d) => {
    const pStats = payMap.get(`${d.billing_year}-${d.billing_month}`) || {
      payment_count: 0,
      payments_sum: 0,
      late_payment_count: 0,
    };
    const duePassed = String(d.due_date) <= todayStr;
    const reconciled = Math.abs(Number(d.total_collected) - Number(pStats.payments_sum)) < 0.01;
    const isComplete = duePassed && Number(d.total_due) > 0 && reconciled;

    return {
      billing_year: Number(d.billing_year),
      billing_month: Number(d.billing_month),
      financial_year: d.financial_year,
      total_due: Number(d.total_due),
      total_collected: Number(d.total_collected),
      total_outstanding: Number(d.total_outstanding),
      payment_count: Number(pStats.payment_count || 0),
      late_payment_count: Number(pStats.late_payment_count || 0),
      is_complete_period: isComplete,
    };
  });

  const aiResult = await invokeForecast({
    periods,
    targetFinancialYear: financialYear,
    missingPeriodsCount,
    expectedMonthlyDue,
    dataSource: 'ACTUAL',
  });

  return {
    financialYear,
    dataSource: aiResult.data_source,
    forecastStatus: aiResult.forecast_status,
    confidenceLevel: aiResult.confidence_level,
    completePeriodsCount: aiResult.complete_periods_count,
    totalPeriodsCount: aiResult.total_periods_count,
    missingPeriodsCount: aiResult.missing_periods_count,
    totalDues: aiResult.total_dues,
    totalCollected: aiResult.total_collected,
    totalOutstanding: aiResult.total_outstanding,
    collectionRatio: aiResult.collection_ratio,
    collectionRatePercent: aiResult.collection_rate_percent,
    latePaymentRatio: aiResult.late_payment_ratio,
    latePaymentRatePercent: aiResult.late_payment_rate_percent,
    estimatedNextMonthCollection: aiResult.estimated_next_month_collection,
    estimatedOutstandingRecovery: aiResult.estimated_outstanding_recovery,
    assumptions: aiResult.assumptions || [],
    explanation: aiResult.explanation,
    evidence: aiResult.evidence || {},
    warnings: aiResult.warnings || [],
    limitations: aiResult.limitations || [],
  };
}
