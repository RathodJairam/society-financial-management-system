/**
 * Escapes a single CSV cell value and neutralizes leading formula characters.
 */
function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Triggers a client-side CSV download for the currently loaded rows only.
 */
export function downloadCsv(filename, headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
  const bodyLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(typeof h.accessor === 'function' ? h.accessor(row) : row[h.accessor])).join(',')
  );

  const csvContent = [headerLine, ...bodyLines].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
