import type { Env } from "./env";

/**
 * D1's free plan stops answering every query, search included, once an account
 * has read 5 million rows in a day (UTC). Bulk mapping gets half, so a few big
 * files can't take the search page down with them.
 */
const DAILY_ROWS_READ = 2_500_000;

/** Whether bulk mapping may still run today. */
export async function hasBulkBudget(env: Env): Promise<boolean> {
  try {
    const row = await env.DB.prepare("SELECT rows_read FROM bulk_usage WHERE day = date('now')")
      .first<{ rows_read: number }>();
    return (row?.rows_read ?? 0) < DAILY_ROWS_READ;
  } catch (err) {
    if (!isMissingTable(err)) throw err;
    // Created here because nothing applies migrations on deploy.
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS bulk_usage (day TEXT PRIMARY KEY, rows_read INTEGER NOT NULL)"
    ).run();
    return true;
  }
}

export async function recordBulkReads(env: Env, rowsRead: number): Promise<void> {
  if (rowsRead === 0) return;
  await env.DB.prepare(
    `INSERT INTO bulk_usage (day, rows_read) VALUES (date('now'), ?1)
     ON CONFLICT (day) DO UPDATE SET rows_read = rows_read + excluded.rows_read`
  )
    .bind(rowsRead)
    .run();
}

function isMissingTable(err: unknown): boolean {
  return err instanceof Error && err.message.includes("no such table");
}
