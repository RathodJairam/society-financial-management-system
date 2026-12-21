/**
 * Computes the April–March financial year string (e.g., '2026-2027')
 * for a given calendar year and month (1-12).
 */
export function getFinancialYear(year, month) {
  if (month >= 4) {
    return `${year}-${year + 1}`;
  }
  return `${year - 1}-${year}`;
}

/**
 * Returns the monthly maintenance due date string (always the 10th of the month).
 */
export function getMonthlyDueDate(year, month) {
  return `${year}-${String(month).padStart(2, '0')}-10`;
}
