import { nanoid } from "nanoid";
import type { BulkJob, CreateBulkJobResponse } from "@icd-mapper/shared";
import { getEnv, getExecutionCtx } from "@/lib/server/env";
import type { Env } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { parseCsv, toCsv } from "@/lib/server/csv";
import { HCC_CSV_HEADERS, hccCsvCells } from "@/lib/server/hcc";
import { searchIcd } from "@/lib/server/search";
import { inputKey, outputKey } from "@/lib/server/r2";
import { json, apiError } from "@/lib/server/respond";


const DIAGNOSIS_COLUMN = "diagnosis_text";
const MAX_BULK_ROWS = 10_000;

export async function POST(req: Request): Promise<Response> {
  const env = getEnv();
  const limited = await enforceRateLimit(env, req, "bulk");
  if (limited) return limited;

  const form = await req.formData().catch(() => null);
  if (!form) return apiError("bad_request", "Expected multipart/form-data", 400);
  const file = form.get("file");
  if (!(file instanceof File)) return apiError("bad_request", "Missing 'file' field", 400);
  if (file.size === 0) return apiError("bad_request", "Empty file", 400);
  if (file.size > 25 * 1024 * 1024) return apiError("bad_request", "File exceeds 25 MB limit", 413);

  const text = await file.text();
  const { headers, rows } = parseCsv(text);
  if (!headers.includes(DIAGNOSIS_COLUMN)) {
    return apiError(
      "bad_request",
      `CSV must contain a '${DIAGNOSIS_COLUMN}' column. Got: ${headers.join(", ")}`,
      400
    );
  }
  if (rows.length === 0) return apiError("bad_request", "CSV has no data rows", 400);
  if (rows.length > MAX_BULK_ROWS) {
    return apiError(
      "too_many_rows",
      `Max ${MAX_BULK_ROWS.toLocaleString("en-US")} rows per upload. Split the file and upload it in parts.`,
      413
    );
  }

  // The job ID is unguessable (nanoid, ~95 bits) and acts as the access token
  // for the status and download endpoints.
  const jobId = nanoid(16);
  const inKey = inputKey(jobId);

  await env.STORAGE.put(inKey, text, {
    httpMetadata: { contentType: "text/csv" },
    customMetadata: { originalName: file.name },
  });

  await env.DB.prepare(
    `INSERT INTO bulk_jobs (id, r2_input_key, status, row_count)
     VALUES (?1, ?2, 'queued', ?3)`
  )
    .bind(jobId, inKey, rows.length)
    .run();

  getExecutionCtx().waitUntil(processBulkJob(env, jobId));

  const job: BulkJob = {
    id: jobId,
    r2_input_key: inKey,
    r2_output_key: null,
    status: "queued",
    row_count: rows.length,
    error: null,
    created_at: new Date().toISOString(),
    completed_at: null,
  };
  return json(
    { job, uploadInstructions: `Poll GET /api/bulk-map/${jobId} for status.` } satisfies CreateBulkJobResponse,
    202
  );
}

async function processBulkJob(env: Env, jobId: string): Promise<void> {
  await env.DB.prepare("UPDATE bulk_jobs SET status = 'processing' WHERE id = ?1")
    .bind(jobId)
    .run();

  try {
    const inKey = inputKey(jobId);
    const obj = await env.STORAGE.get(inKey);
    if (!obj) throw new Error(`Input not found: ${inKey}`);
    const text = await obj.text();
    const { rows } = parseCsv(text);

    const outRows: Array<Record<string, string>> = [];
    for (const row of rows) {
      const input = (row[DIAGNOSIS_COLUMN] ?? "").trim();
      if (!input) {
        outRows.push({ ...row, icd10_code: "", icd10_description: "", confidence: "", ...hccCsvCells(undefined) });
        continue;
      }
      const matches = await searchIcd(env.DB, input, 1);
      const top = matches[0];
      outRows.push({
        ...row,
        icd10_code: top?.code ?? "",
        icd10_description: top?.description ?? "",
        confidence: top ? top.confidence.toFixed(4) : "",
        ...hccCsvCells(top),
      });
    }

    const outHeaders = unique([
      ...Object.keys(rows[0] ?? {}),
      "icd10_code",
      "icd10_description",
      "confidence",
      ...HCC_CSV_HEADERS,
    ]);
    const outCsv = toCsv(outHeaders, outRows);
    const outKey = outputKey(jobId);
    await env.STORAGE.put(outKey, outCsv, { httpMetadata: { contentType: "text/csv" } });

    await env.DB.prepare(
      `UPDATE bulk_jobs
       SET status = 'completed', r2_output_key = ?1, completed_at = datetime('now')
       WHERE id = ?2`
    )
      .bind(outKey, jobId)
      .run();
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
