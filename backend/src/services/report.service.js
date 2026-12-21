import { getYearlyFinancialAggregates } from '../models/report.model.js';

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
