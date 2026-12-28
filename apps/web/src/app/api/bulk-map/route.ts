import { nanoid } from "nanoid";
import type { BulkJob, CreateBulkJobResponse, IcdMatch } from "@icd-mapper/shared";
import {
  LOOKUP_BATCH,
  MAX_API_ROWS,
  MAX_FILE_BYTES,
  decodeCsv,
  describeCsvError,
  diagnosesIn,
  findDiagnosisColumn,
  isExcelFile,
  readBulkCsv,
  writeBulkCsv,
  type BulkInput,
} from "@/lib/bulk-csv";
import { hasBulkBudget, recordBulkReads } from "@/lib/server/bulk-budget";
import { CsvError } from "@/lib/server/csv";
import { getEnv, getExecutionCtx } from "@/lib/server/env";
import type { Env } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { searchTopMatches } from "@/lib/server/search";
import { outputKey } from "@/lib/server/r2";
import { json, apiError, dailyLimitError } from "@/lib/server/respond";

// Room for the multipart wrapper around the file.
const MAX_BODY_BYTES = MAX_FILE_BYTES + 64 * 1024;

/**
 * Upload API for scripts. The Bulk page doesn't use it: background work here
 * is cancelled after 30 seconds, so it only takes small files.
 */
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

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isExcelFile(bytes)) {
    return apiError("bad_request", "This is an Excel workbook. Save it as CSV first.", 400);
  }

  let csv: BulkInput;
  try {
    csv = readBulkCsv(decodeCsv(bytes), MAX_API_ROWS);
  } catch (err) {
    if (!(err instanceof CsvError)) throw err;
    const { code, message } = describeCsvError(err, MAX_API_ROWS);
    return apiError(code, message, err.problem === "quote" ? 400 : 413);
  }
  const column = findDiagnosisColumn(csv.headers);
  if (column === -1) {
    return apiError(
      "bad_request",
      `CSV must contain a 'diagnosis_text' column. Got: ${csv.headers.join(", ").slice(0, 500)}`,
      400
    );
  }
  if (csv.lines.length === 0) return apiError("bad_request", "CSV has no data rows", 400);
  if (!(await hasBulkBudget(env))) return dailyLimitError();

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
    .bind(jobId, csv.lines.length)
    .run();

  getExecutionCtx().waitUntil(processBulkJob(env, jobId, csv, column));

  const job: BulkJob = {
    id: jobId,
    r2_output_key: null,
    status: "queued",
    row_count: csv.lines.length,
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
  csv: BulkInput,
  column: number
): Promise<void> {
  await env.DB.prepare("UPDATE bulk_jobs SET status = 'processing' WHERE id = ?1")
    .bind(jobId)
    .run();

  try {
    const texts = diagnosesIn(csv, column);
    const matches = new Map<string, IcdMatch | null>();
    for (let i = 0; i < texts.length; i += LOOKUP_BATCH) {
      const batch = texts.slice(i, i + LOOKUP_BATCH);
      const { results, rowsRead } = await searchTopMatches(env.DB, batch);
      batch.forEach((text, n) => matches.set(text, results[n]!));
      await recordBulkReads(env, rowsRead);
    }

    const outKey = outputKey(jobId);
    await env.STORAGE.put(outKey, writeBulkCsv(csv, column, matches).text, {
      httpMetadata: { contentType: "text/csv" },
    });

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
