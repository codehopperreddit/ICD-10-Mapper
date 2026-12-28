/**
 * Tiny RFC-4180-ish CSV parser/serializer (no dependency). Used by the Bulk
 * page in the browser and by the upload API, so both treat a file the same way.
 */

export type CsvProblem = "rows" | "columns" | "rowLength" | "quote";

/** Thrown as soon as a file can't be read safely, before the rest is parsed. */
export class CsvError extends Error {
  constructor(
    public readonly problem: CsvProblem,
    /** Line in the file (from 1) where the row with the problem starts. */
    public readonly line: number
  ) {
    super(`CSV problem: ${problem} (line ${line})`);
    this.name = "CsvError";
  }
}

export interface CsvLimits {
  maxRows: number;
  maxColumns: number;
  maxRowLength: number;
}

export interface RawCsv {
  headers: string[];
  delimiter: string;
  /** Data rows as raw text; blank lines between rows are kept as "". */
  lines: string[];
  /** Line in the file where each entry of `lines` starts. */
  lineNumbers: number[];
}

const DELIMITERS = [",", ";", "\t", "|"];

/**
 * Split a CSV into its header names and raw data lines. Limits are enforced
 * while splitting, and rows stay as raw text until parseLine, because parsed
 * cells take many times more memory than the file and can exhaust the Worker.
 */
export function readCsv(text: string, limits: CsvLimits): RawCsv {
  const delimiter = detectDelimiter(text);
  let headers: string[] | null = null;
  const lines: string[] = [];
  const lineNumbers: number[] = [];
  let end = 0; // length up to the last row that isn't blank

  for (const { line, lineNumber } of splitLines(text, delimiter, limits.maxRowLength)) {
    const blank = !line.trim();
    if (!headers) {
      if (blank) continue;
      headers = parseLine(line, delimiter).map((h) => h.trim());
      if (headers.length > limits.maxColumns) throw new CsvError("columns", lineNumber);
      continue;
    }
    if (!blank && lines.length >= limits.maxRows) throw new CsvError("rows", lineNumber);
    // Past the limit only blank lines are left; they are dropped as trailing.
    if (lines.length >= limits.maxRows) continue;
    lines.push(blank ? "" : line);
    lineNumbers.push(lineNumber);
    if (!blank) end = lines.length;
  }
  lines.length = end;
  lineNumbers.length = end;
  return { headers: headers ?? [], delimiter, lines, lineNumbers };
}

/** The separator that splits the header into the most cells; comma on a tie. */
function detectDelimiter(text: string): string {
  const header = /[^\r\n]*\S[^\r\n]*/.exec(text)?.[0] ?? "";
  let best = ",";
  let most = 1;
  for (const d of DELIMITERS) {
    const cells = parseLine(header, d).length;
    if (cells > most) {
      best = d;
      most = cells;
    }
  }
  return best;
}

/** Serialize one row, without the trailing newline. */
export function csvLine(cells: string[], delimiter = ","): string {
  return cells
    .map((cell) => {
      const out = escape(cell);
      // escape() quotes for commas; other separators need quoting too.
      return delimiter !== "," && out.includes(delimiter) && !out.startsWith('"') ? `"${out}"` : out;
    })
    .join(delimiter);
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
 * Walk the text one row at a time. A quote is only special at the start of a
 * cell, so an inch mark (5" cut) is ordinary text instead of swallowing the
 * rows after it. Rows are cut out with slice() rather than built a character
 * at a time, which would cost ~32 bytes of memory per character.
 */
function* splitLines(
  text: string,
  delimiter: string,
  maxLength: number
): Generator<{ line: string; lineNumber: number }> {
  let start = 0;
  let fileLine = 1;
  let rowLine = 1;
  let inQuotes = false;
  let cellStart = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const newline = ch === "\n" || (ch === "\r" && text[i + 1] !== "\n");
    if (newline) fileLine++;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') i++;
        else inQuotes = false;
      }
    } else if (newline) {
      const end = ch === "\n" && i > start && text[i - 1] === "\r" ? i - 1 : i;
      yield { line: text.slice(start, end), lineNumber: rowLine };
      start = i + 1;
      rowLine = fileLine;
      cellStart = true;
    } else if (ch === delimiter) {
      cellStart = true;
    } else if (cellStart && ch === '"') {
      inQuotes = true;
      cellStart = false;
    } else if (ch !== " ") {
      cellStart = false;
    }
    if (i - start >= maxLength) throw new CsvError(inQuotes ? "quote" : "rowLength", rowLine);
  }
  if (inQuotes) throw new CsvError("quote", rowLine);
  if (text.length > start) yield { line: text.slice(start), lineNumber: rowLine };
}

/** Parse one row into cells, with the same quote rules as splitLines. */
export function parseLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let i = 0;
  for (;;) {
    let open = i;
    while (line[open] === " ") open++;
    let cell = "";
    if (line[open] === '"') {
      i = open + 1;
      for (;;) {
        const close = line.indexOf('"', i);
        if (close === -1) {
          cell += line.slice(i);
          i = line.length;
          break;
        }
        cell += line.slice(i, close);
        i = close + 1;
        if (line[i] !== '"') break;
        cell += '"';
        i++;
      }
    }
    const next = line.indexOf(delimiter, i);
    if (next === -1) {
      out.push(cell + line.slice(i));
      return out;
    }
    out.push(cell + line.slice(i, next));
    i = next + 1;
  }
}
