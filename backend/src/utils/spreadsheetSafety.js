/**
 * Neutralizes spreadsheet formula injection (CWE-1236) on text cells.
 * Preserves numbers and dates untouched.
 */
export function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || value instanceof Date) return value;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Formats a numeric value using Indian numbering with INR symbol.
 */
export function formatInr(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-Rs. ${abs}` : `Rs. ${abs}`;
}

/**
 * Formats a numeric value with ₹ symbol for UI/text summaries.
 */
export function formatInrSymbol(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₹${abs}` : `₹${abs}`;
}
