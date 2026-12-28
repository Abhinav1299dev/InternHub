/**
 * Rows as a CSV file that opens correctly in Excel, including names outside English.
 * A cell starting with one of these is run as a formula by spreadsheets, so it is kept as text.
 */
const FORMULA = /^[=+\-@\t\r]/;

function cell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  const text = FORMULA.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(columns, rows) {
  const lines = [Object.values(columns), ...rows.map((row) => Object.keys(columns).map((key) => row[key]))];
  return `\uFEFF${lines.map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`;
}
