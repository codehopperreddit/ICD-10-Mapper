/**
 * The bulk mapping steps shared by the Bulk page (in the browser) and the
 * upload API (in the Worker): read a CSV, list the diagnoses to look up, and
 * write the same rows back with the code columns added.
 */
import type { IcdMatch } from "@icd-mapper/shared";
import { csvLine, parseLine, readCsv, CsvError, type CsvLimits, type RawCsv } from "./server/csv";
import { HCC_CSV_HEADERS, hccCsvCells } from "./server/hcc";

/** Example file to fill in, served from public/. */
export const TEMPLATE_PATH = "/icd-mapper-template.csv";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_COLUMNS = 100;
/** Rows per file on the Bulk page, which looks codes up in small batches. */
export const MAX_PAGE_ROWS = 10_000;
/** Rows per upload to the API, which has to finish within 30 seconds. */
export const MAX_API_ROWS = 500;
/** Diagnoses per request to /api/bulk-map/lookup. */
export const LOOKUP_BATCH = 25;
/** Longer diagnoses are cut to this length for the search, not in the output. */
export const MAX_TEXT_CHARS = 500;

const MAX_ROW_CHARS = 100_000;

export function csvLimits(maxRows: number): CsvLimits {
  return { maxRows, maxColumns: MAX_COLUMNS, maxRowLength: MAX_ROW_CHARS };
}

/** Accepted names for the diagnosis column, ignoring case, spaces and punctuation. */
const DIAGNOSIS_NAMES = [
  "diagnosistext",
  "diagnosis",
  "diagnoses",
  "diagnosisdescription",
  "dx",
  "dxtext",
  "dxdescription",
];

/** Index of the diagnosis column, or -1. */
export function findDiagnosisColumn(headers: string[]): number {
  const names = headers.map((h) => h.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
  for (const name of DIAGNOSIS_NAMES) {
    const i = names.indexOf(name);
    if (i !== -1) return i;
  }
  return -1;
}

/** Excel saves CSVs as UTF-8, UTF-16 or Windows-1252 depending on the menu choice. */
export function decodeCsv(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Excel workbooks are zip files (.xlsx) or OLE files (.xls), whatever they are named. */
export function isExcelFile(bytes: Uint8Array): boolean {
  return (bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf);
}

/** What to tell the person about a file that can't be read, with an API error code. */
export function describeCsvError(err: CsvError, maxRows: number): { code: string; message: string } {
  switch (err.problem) {
    case "rows":
      return {
        code: "too_many_rows",
        message: `Max ${maxRows.toLocaleString("en-US")} rows per file. Split the file and map it in parts.`,
      };
    case "columns":
      return {
        code: "too_many_columns",
        message: `Line ${err.line} has more than ${MAX_COLUMNS} columns. Remove the columns you don't need.`,
      };
    case "rowLength":
      return {
        code: "row_too_long",
        message: `The row at line ${err.line} is longer than ${MAX_ROW_CHARS.toLocaleString("en-US")} characters.`,
      };
    case "quote":
      return {
        code: "unclosed_quote",
        message: `Line ${err.line} has a cell that starts with a quote (") that is never closed. Fix that line and try again.`,
      };
  }
}

export interface BulkInput extends RawCsv {
  /** Cells in the widest row; more than `headers` when a row has extra cells. */
  width: number;
}

export function readBulkCsv(text: string, maxRows: number): BulkInput {
  const csv = readCsv(text, csvLimits(maxRows));
  let width = csv.headers.length;
  csv.lines.forEach((line, i) => {
    width = Math.max(width, cellsOf(csv, line).length);
    if (width > MAX_COLUMNS) throw new CsvError("columns", csv.lineNumbers[i]!);
  });
  return { ...csv, width };
}

function cellsOf(csv: RawCsv, line: string): string[] {
  const cells = parseLine(line, csv.delimiter);
  const columns = csv.headers.length;
  // In a plain list of diagnoses, an unquoted comma is part of the diagnosis.
  if (columns === 1 && cells.length > 1) return [line];
  while (cells.length > columns && !cells[cells.length - 1]!.trim()) cells.pop();
  return cells;
}

/**
 * The text to look up for a row, or "" for none. A row with more cells than
 * the header usually has an unquoted comma, which may have cut the diagnosis
 * short ("diabetes, type 2"), so it isn't guessed at.
 */
function diagnosisOf(csv: RawCsv, cells: string[], column: number): string {
  if (cells.length > csv.headers.length) return "";
  return normalizeText(cells[column] ?? "");
}

function normalizeText(cell: string): string {
  return cell.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_CHARS).trim();
}

/** Every different diagnosis in the file. */
export function diagnosesIn(csv: BulkInput, column: number): string[] {
  const texts = new Set<string>();
  for (const line of csv.lines) texts.add(diagnosisOf(csv, cellsOf(csv, line), column));
  texts.delete("");
  return [...texts];
}

export interface BulkSummary {
  rows: number;
  mapped: number;
  /** Mapped, but with a confidence under 50%. */
  lowConfidence: number;
  noMatch: number;
  /** No diagnosis in the row. */
  blank: number;
  /** Lines left without a code because they have more cells than the header. */
  extraCellLines: number[];
}

/** The uploaded rows, unchanged and in order, with the code columns added. */
export function writeBulkCsv(
  csv: BulkInput,
  column: number,
  matches: ReadonlyMap<string, IcdMatch | null>
): { text: string; summary: BulkSummary } {
  const headers = [...csv.headers];
  for (let n = 1; headers.length < csv.width; n++) headers.push(freeName(`extra_${n}`, headers));
  const added = ["icd10_code", "icd10_description", "confidence", ...HCC_CSV_HEADERS];
  // Never reuse a name from the file: its own icd10_code column stays as it is.
  for (const name of added) headers.push(freeName(name, headers));

  const summary: BulkSummary = {
    rows: csv.lines.length,
    mapped: 0,
    lowConfidence: 0,
    noMatch: 0,
    blank: 0,
    extraCellLines: [],
  };
  const out = [csvLine(headers, csv.delimiter)];
  csv.lines.forEach((line, i) => {
    const cells = cellsOf(csv, line);
    const text = diagnosisOf(csv, cells, column);
    const match = (text && matches.get(text)) || undefined;
    if (match) {
      summary.mapped++;
      if (match.confidence < 0.5) summary.lowConfidence++;
    } else if (text) summary.noMatch++;
    else if (cells.length > csv.headers.length) summary.extraCellLines.push(csv.lineNumbers[i]!);
    else summary.blank++;

    while (cells.length < csv.width) cells.push("");
    const hcc = hccCsvCells(match);
    cells.push(
      match?.code ?? "",
      match?.description ?? "",
      match ? match.confidence.toFixed(4) : "",
      ...HCC_CSV_HEADERS.map((h) => hcc[h]!)
    );
    out.push(csvLine(cells, csv.delimiter));
  });
  return { text: out.join("\n") + "\n", summary };
}

function freeName(name: string, taken: string[]): string {
  const used = new Set(taken.map((h) => h.toLowerCase()));
  let candidate = name;
  for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${name}_${n}`;
  return candidate;
}
