import type { HccCategories, IcdMatch } from "@icd-mapper/shared";

/** HccCategories key -> icd10_hcc_mappings column. */
const MODEL_COLUMNS: Array<[keyof HccCategories, string]> = [
  ["v24", "hcc_v24"],
  ["v28", "hcc_v28"],
  ["esrd_v21", "hcc_esrd_v21"],
  ["esrd_v24", "hcc_esrd_v24"],
  ["rxhcc_v08", "rxhcc_v08"],
];

/**
 * SQL expression returning a code's mapping rows as a JSON array of arrays, in
 * MODEL_COLUMNS order. Reading them inside the search query keeps the number of
 * D1 calls per search unchanged, which matters for bulk jobs.
 */
export function hccJsonSql(codeIdExpr: string): string {
  const columns = MODEL_COLUMNS.map(([, column]) => `m.${column}`).join(", ");
  return `(SELECT json_group_array(json_array(${columns}))
           FROM icd10_hcc_mappings m WHERE m.icd10_code_id = ${codeIdExpr})`;
}

/** Merge a code's mapping rows into one sorted, de-duplicated list per model. */
export function parseHccJson(raw: string): HccCategories {
  const rows = JSON.parse(raw) as Array<Array<number | null>>;
  const hcc: HccCategories = { v24: [], v28: [], esrd_v21: [], esrd_v24: [], rxhcc_v08: [] };
  MODEL_COLUMNS.forEach(([model], i) => {
    const values = rows.map((row) => row[i]).filter((v): v is number => v != null);
    hcc[model] = [...new Set(values)].sort((a, b) => a - b);
  });
  return hcc;
}

/**
 * Columns added to bulk CSV output. Prefixed so they can't overwrite HCC
 * columns already in the uploaded file.
 */
export const HCC_CSV_HEADERS = [
  "icd10_has_hcc",
  ...MODEL_COLUMNS.map(([, column]) => `icd10_${column}`),
];

/**
 * CSV cells for a match. `icd10_has_hcc` separates "code has no HCC" (no) from
 * "no code was found" (blank). Several categories in one model are joined by ";".
 */
export function hccCsvCells(match: IcdMatch | undefined): Record<string, string> {
  const hasHcc = match && MODEL_COLUMNS.some(([model]) => match.hcc[model].length > 0);
  const cells: Record<string, string> = {
    icd10_has_hcc: match ? (hasHcc ? "yes" : "no") : "",
  };
  for (const [model, column] of MODEL_COLUMNS) {
    cells[`icd10_${column}`] = match ? match.hcc[model].join(";") : "";
  }
  return cells;
}
