import type { BulkJob, BulkJobResponse } from "@icd-mapper/shared";
import { getEnv } from "@/lib/server/env";
import { BULK_RETENTION, deleteBulkJob } from "@/lib/server/bulk-retention";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { json, apiError } from "@/lib/server/respond";

// No auth: the unguessable job ID is the capability.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ jobId: string }> }
): Promise<Response> {
  const env = getEnv();
  const limited = await enforceRateLimit(env, req, "job");
  if (limited) return limited;
  const { jobId } = await params;

  const job = await env.DB.prepare(
    `SELECT id, r2_output_key, status, row_count, error, created_at, completed_at
     FROM bulk_jobs WHERE id = ?1 AND created_at > datetime('now', ?2)`
  )
    .bind(jobId, BULK_RETENTION)
    .first<BulkJob>();

  if (!job) return apiError("not_found", "Job not found or expired", 404);

  const downloadUrl =
    job.status === "completed" && job.r2_output_key
      ? `${new URL(req.url).origin}/api/bulk-map/${encodeURIComponent(job.id)}/download`
      : null;

  return json({ job, downloadUrl } satisfies BulkJobResponse);
}

/** Delete the job and its result now instead of waiting for it to expire. */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ jobId: string }> }
): Promise<Response> {
  const env = getEnv();
  const limited = await enforceRateLimit(env, req, "job");
  if (limited) return limited;
  const { jobId } = await params;
  const deleted = await deleteBulkJob(env, jobId);
  return deleted ? json({ deleted: true }) : apiError("not_found", "Job not found or expired", 404);
}
