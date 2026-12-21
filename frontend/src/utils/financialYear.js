/**
 * Computes April–March financial year string (e.g. '2026-2027') matching backend logic.
 */
export function getCurrentFinancialYear(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  return month >= 4 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

/**
 * Generates the current + previous 5 April–March financial years for filtering.
 */
export function getFinancialYearOptions(count = 6) {
  const currentFy = getCurrentFinancialYear();
  const startYear = Number(currentFy.split('-')[0]);
  const options = [];

  for (let i = 0; i < count; i += 1) {
    const y = startYear - i;
    options.push(`${y}-${y + 1}`);
  }
  return options;
}

export function formatShortDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
