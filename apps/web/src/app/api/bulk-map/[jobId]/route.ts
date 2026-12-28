import type { BulkJob, BulkJobResponse } from "@icd-mapper/shared";
import { getEnv } from "@/lib/server/env";
import { BULK_RETENTION, deleteBulkJob } from "@/lib/server/bulk-retention";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { json, apiError } from "@/lib/server/respond";

const STALLED_MS = 2 * 60 * 1000;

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

  // Background work is cut off 30 seconds after the upload, and a job stopped
  // that way can't mark itself as failed.
  if (
    (job.status === "queued" || job.status === "processing") &&
    Date.now() - Date.parse(`${job.created_at.replace(" ", "T")}Z`) > STALLED_MS
  ) {
    job.status = "failed";
    job.error = "The job was stopped before it finished. Please upload the file again.";
  }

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
