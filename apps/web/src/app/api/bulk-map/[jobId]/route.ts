import type { BulkJob, BulkJobResponse } from "@icd-mapper/shared";
import { getEnv } from "@/lib/server/env";
import { json, apiError } from "@/lib/server/respond";

// No auth: the unguessable job ID is the capability.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ jobId: string }> }
): Promise<Response> {
  const env = getEnv();
  const { jobId } = await params;

  const job = await env.DB.prepare(
    `SELECT id, r2_input_key, r2_output_key, status, row_count, error, created_at, completed_at
     FROM bulk_jobs WHERE id = ?1`
  )
    .bind(jobId)
    .first<BulkJob>();

  if (!job) return apiError("not_found", "Job not found", 404);

  const downloadUrl =
    job.status === "completed" && job.r2_output_key
      ? `${new URL(req.url).origin}/api/bulk-map/${encodeURIComponent(job.id)}/download`
      : null;

  return json({ job, downloadUrl } satisfies BulkJobResponse);
}
