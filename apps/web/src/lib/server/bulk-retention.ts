import type { Env } from "./env";
import { outputKey } from "./r2";

/** SQLite date modifier: how long a bulk result can be downloaded. */
export const BULK_RETENTION = "-24 hours";

const PURGE_BATCH = 500;
const MAX_BATCHES = 10;

/** Delete one job and its result file. Returns false if the job doesn't exist. */
export async function deleteBulkJob(env: Env, jobId: string): Promise<boolean> {
  const { meta } = await env.DB.prepare("DELETE FROM bulk_jobs WHERE id = ?1").bind(jobId).run();
  if (meta.changes === 0) return false;
  await env.STORAGE.delete(outputKey(jobId));
  return true;
}

/**
 * Delete every job past the retention period, with its result file. Run by the
 * hourly cron in worker.ts. Files go first, so a failure leaves the rows in
 * place and the next run retries them.
 */
export async function purgeExpiredBulkJobs(env: Env): Promise<number> {
  let purged = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const { results } = await env.DB.prepare(
      `SELECT id FROM bulk_jobs WHERE created_at <= datetime('now', ?1) ORDER BY created_at LIMIT ?2`
    )
      .bind(BULK_RETENTION, PURGE_BATCH)
      .all<{ id: string }>();
    if (results.length === 0) break;

    await env.STORAGE.delete(results.map((r) => outputKey(r.id)));
    await env.DB.prepare("DELETE FROM bulk_jobs WHERE id IN (SELECT value FROM json_each(?1))")
      .bind(JSON.stringify(results.map((r) => r.id)))
      .run();
    purged += results.length;
    if (results.length < PURGE_BATCH) break;
  }
  return purged;
}
