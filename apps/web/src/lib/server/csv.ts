/**
 * Tiny RFC-4180-ish CSV parser/serializer (no dependency).
 */

export type CsvRow = Record<string, string>;

/** Thrown as soon as a file goes over a limit, before the rest is parsed. */
export class CsvLimitError extends Error {
  constructor(public readonly limit: "rows" | "columns" | "rowLength") {
    super(`CSV has too many ${limit}`);
    this.name = "CsvLimitError";
  }
}

/**
 * Split a CSV into its header names and raw data lines. Limits are enforced
 * while splitting, and rows stay as raw text until parseRow, because parsed
 * cells take many times more memory than the file and can exhaust the Worker.
 */
export function readCsv(
  text: string,
  limits: { maxRows: number; maxColumns: number; maxRowLength: number }
): { headers: string[]; lines: string[] } {
  let headers: string[] | null = null;
  const lines: string[] = [];

  for (const line of splitLines(text, limits.maxRowLength)) {
    if (!headers) {
      headers = parseLine(line, limits.maxColumns + 1).map((h) => h.trim());
      if (headers.length > limits.maxColumns) throw new CsvLimitError("columns");
      continue;
    }
    if (!line.trim()) continue;
    if (lines.length >= limits.maxRows) throw new CsvLimitError("rows");
    lines.push(line);
  }
  return { headers: headers ?? [], lines };
}

/** Parse one data line. Cells missing from a short row are left out. */
export function parseRow(line: string, headers: string[]): CsvRow {
  const row: CsvRow = {};
  parseLine(line, headers.length).forEach((value, j) => {
    row[headers[j]!] = value;
  });
  return row;
}

/** Serialize one row, without the trailing newline. */
export function csvLine(headers: string[], row: CsvRow): string {
  return headers.map((h) => escape(row[h] ?? "")).join(",");
}

export function csvHeader(headers: string[]): string {
  return headers.map(escape).join(",");
}

/**
 * Spreadsheets run cells that start with these characters as formulas, and the
 * cells come from whoever made the CSV. A leading apostrophe makes them text.
 * Plain numbers such as -5 or +1.5 are left alone.
 */
function neutralizeFormula(value: string): string {
  if (!/^[=+\-@\t\r]/.test(value) || /^[+-]?\d+(\.\d+)?$/.test(value)) return value;
  return `'${value}`;
}

function escape(raw: string): string {
  const value = neutralizeFormula(raw);
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Split on newlines while respecting quoted regions. Lines and cells are cut
 * out with slice() rather than built a character at a time, which would cost
 * ~32 bytes of memory per character.
 */
function* splitLines(text: string, maxLength: number): Generator<string> {
  let start = 0;
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      // An escaped "" toggles twice, so it leaves the state unchanged.
      inQuotes = !inQuotes;
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (i > start) yield text.slice(start, i);
      start = i + 1;
    }
    if (i - start >= maxLength) throw new CsvLimitError("rowLength");
  }
  if (text.length > start) yield text.slice(start);
}

/** Parse one line, stopping after `maxCells` cells. */
function parseLine(line: string, maxCells: number): string[] {
  const out: string[] = [];
  let current = "";
  let start = 0; // start of the text not yet added to `current`
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      current += line.slice(start, i);
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      start = i + 1;
    } else if (ch === "," && !inQuotes) {
      out.push(current + line.slice(start, i));
      if (out.length >= maxCells) return out;
      current = "";
      start = i + 1;
    }
  }
  out.push(current + line.slice(start));
  return out;
}
