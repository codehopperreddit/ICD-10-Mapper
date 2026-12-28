import { nanoid } from "nanoid";
import type { BulkJob, CreateBulkJobResponse } from "@icd-mapper/shared";
import { getEnv, getExecutionCtx } from "@/lib/server/env";
import type { Env } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { CsvLimitError, csvHeader, csvLine, parseRow, readCsv } from "@/lib/server/csv";
import { HCC_CSV_HEADERS, hccCsvCells } from "@/lib/server/hcc";
import { searchIcd } from "@/lib/server/search";
import { outputKey } from "@/lib/server/r2";
import { json, apiError } from "@/lib/server/respond";


const DIAGNOSIS_COLUMN = "diagnosis_text";
const MAX_BULK_ROWS = 10_000;
const MAX_BULK_COLUMNS = 100;
const MAX_ROW_CHARS = 100_000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
// Room for the multipart wrapper around the file.
const MAX_BODY_BYTES = MAX_FILE_BYTES + 64 * 1024;

export async function POST(req: Request): Promise<Response> {
  const env = getEnv();
  const limited = await enforceRateLimit(env, req, "bulk");
  if (limited) return limited;

  // Reject oversized bodies before buffering them in memory.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return apiError("bad_request", "File exceeds 10 MB limit", 413);
  }

  const form = await req.formData().catch(() => null);
  if (!form) return apiError("bad_request", "Expected multipart/form-data", 400);
  const file = form.get("file");
  if (!(file instanceof File)) return apiError("bad_request", "Missing 'file' field", 400);
  if (file.size === 0) return apiError("bad_request", "Empty file", 400);
  if (file.size > MAX_FILE_BYTES) return apiError("bad_request", "File exceeds 10 MB limit", 413);

  let headers: string[];
  let lines: string[];
  try {
    ({ headers, lines } = readCsv(await file.text(), {
      maxRows: MAX_BULK_ROWS,
      maxColumns: MAX_BULK_COLUMNS,
      maxRowLength: MAX_ROW_CHARS,
    }));
  } catch (err) {
    if (!(err instanceof CsvLimitError)) throw err;
    const messages = {
      columns: ["too_many_columns", `Max ${MAX_BULK_COLUMNS} columns per upload. Remove the columns you don't need.`],
      rows: [
        "too_many_rows",
        `Max ${MAX_BULK_ROWS.toLocaleString("en-US")} rows per upload. Split the file and upload it in parts.`,
      ],
      rowLength: [
        "row_too_long",
        `A row is longer than ${MAX_ROW_CHARS.toLocaleString("en-US")} characters. Check the file for an unclosed quote (").`,
      ],
    } as const;
    const [code, message] = messages[err.limit];
    return apiError(code, message, 413);
  }
  if (!headers.includes(DIAGNOSIS_COLUMN)) {
    return apiError(
      "bad_request",
      `CSV must contain a '${DIAGNOSIS_COLUMN}' column. Got: ${headers.join(", ")}`,
      400
    );
  }
  if (lines.length === 0) return apiError("bad_request", "CSV has no data rows", 400);

  // The job ID is unguessable (nanoid, ~95 bits) and acts as the access token
  // for the status and download endpoints.
  const jobId = nanoid(16);

  // The upload itself is never stored: it may hold patient details. Only the
  // result is, until it expires (see bulk-retention.ts). r2_input_key is a
  // leftover NOT NULL column.
  await env.DB.prepare(
    `INSERT INTO bulk_jobs (id, r2_input_key, status, row_count)
     VALUES (?1, '', 'queued', ?2)`
  )
    .bind(jobId, lines.length)
    .run();

  getExecutionCtx().waitUntil(processBulkJob(env, jobId, headers, lines));

  const job: BulkJob = {
    id: jobId,
    r2_output_key: null,
    status: "queued",
    row_count: lines.length,
    error: null,
    created_at: new Date().toISOString(),
    completed_at: null,
  };
  return json(
    { job, uploadInstructions: `Poll GET /api/bulk-map/${jobId} for status.` } satisfies CreateBulkJobResponse,
    202
  );
}

async function processBulkJob(
  env: Env,
  jobId: string,
  headers: string[],
  lines: string[]
): Promise<void> {
  await env.DB.prepare("UPDATE bulk_jobs SET status = 'processing' WHERE id = ?1")
    .bind(jobId)
    .run();

  try {
    const outHeaders = unique([
      ...headers,
      "icd10_code",
      "icd10_description",
      "confidence",
      ...HCC_CSV_HEADERS,
    ]);
    const out = [csvHeader(outHeaders)];
    for (const line of lines) {
      const row = parseRow(line, headers);
      const input = (row[DIAGNOSIS_COLUMN] ?? "").trim();
      const top = input ? (await searchIcd(env.DB, input, 1))[0] : undefined;
      row.icd10_code = top?.code ?? "";
      row.icd10_description = top?.description ?? "";
      row.confidence = top ? top.confidence.toFixed(4) : "";
      Object.assign(row, hccCsvCells(top));
      out.push(csvLine(outHeaders, row));
    }

    const outKey = outputKey(jobId);
    await env.STORAGE.put(outKey, out.join("\n") + "\n", { httpMetadata: { contentType: "text/csv" } });

    const { meta } = await env.DB.prepare(
      `UPDATE bulk_jobs
       SET status = 'completed', r2_output_key = ?1, completed_at = datetime('now')
       WHERE id = ?2`
    )
      .bind(outKey, jobId)
      .run();
    // The job was deleted while it was still running.
    if (meta.changes === 0) await env.STORAGE.delete(outKey);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await env.DB.prepare(
      `UPDATE bulk_jobs
       SET status = 'failed', error = ?1, completed_at = datetime('now')
       WHERE id = ?2`
    )
      .bind(message, jobId)
      .run();
  }
}

function unique<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}
