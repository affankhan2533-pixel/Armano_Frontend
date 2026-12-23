/**
 * Escape and neutralize CSV cells against formula injection (CSV / Spreadsheet Injection).
 * Prefixes leading =, +, -, @, tab, or CR characters with a single quote.
 */
export function sanitizeCsvCell(val) {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
