import { getEnv } from "@/lib/server/env";
import { BULK_RETENTION } from "@/lib/server/bulk-retention";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { apiError } from "@/lib/server/respond";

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
    "SELECT r2_output_key FROM bulk_jobs WHERE id = ?1 AND created_at > datetime('now', ?2)"
  )
    .bind(jobId, BULK_RETENTION)
    .first<{ r2_output_key: string | null }>();
  if (!job?.r2_output_key) return apiError("not_found", "Output not ready or expired", 404);

  const obj = await env.STORAGE.get(job.r2_output_key);
  if (!obj) return apiError("not_found", "Output expired", 404);

  return new Response(obj.body as unknown as ReadableStream, {
    headers: {
      "Content-Type": "text/csv",
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="icd-mapper-${jobId}.csv"`,
    },
  });
}
