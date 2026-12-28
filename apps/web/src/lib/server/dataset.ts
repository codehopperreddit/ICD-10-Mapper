import type { Env } from "@/lib/server/env";

/** The CMS mappings file currently loaded in D1 (one row, kept by the ingest sync). */
export interface LoadedDataset {
  sourceFile: string;
  sourceUrl: string | null;
  paymentYears: string | null;
  rowCount: number | null;
  codeCount: number | null;
  loadedAt: string | null; // UTC "YYYY-MM-DD HH:MM:SS"
  checkedAt: string;
}

/** Returns null when the sync hasn't written the row yet (or the table is missing). */
export async function getLoadedDataset(env: Env): Promise<LoadedDataset | null> {
  try {
    const row = await env.DB.prepare(
      `SELECT source_file, source_url, payment_years, row_count, code_count, loaded_at, checked_at
       FROM icd_dataset WHERE id = 1`
    ).first<{
      source_file: string;
      source_url: string | null;
      payment_years: string | null;
      row_count: number | null;
      code_count: number | null;
      loaded_at: string | null;
      checked_at: string;
    }>();
    if (!row) return null;
    return {
      sourceFile: row.source_file,
      sourceUrl: row.source_url,
      paymentYears: row.payment_years,
      rowCount: row.row_count,
      codeCount: row.code_count,
      loadedAt: row.loaded_at,
      checkedAt: row.checked_at,
    };
  } catch {
    return null; // table not created yet
  }
}

const CODE_COUNT_KEY = "stats:code_count";
const CODE_COUNT_TTL_SECONDS = 6 * 60 * 60;

/**
 * How many codes are searchable right now, or null if D1 can't say.
 * COUNT(*) reads every row, so the number is kept in KV for six hours.
 */
export async function getCodeCount(env: Env): Promise<number | null> {
  try {
    const cached = Number(await env.CACHE.get(CODE_COUNT_KEY));
    if (cached > 0) return cached;
  } catch {
    // KV unavailable: count directly.
  }
  try {
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM icd10_codes").first<{ n: number }>();
    if (!row?.n) return null;
    await env.CACHE.put(CODE_COUNT_KEY, String(row.n), {
      expirationTtl: CODE_COUNT_TTL_SECONDS,
    }).catch(() => undefined);
    return row.n;
  } catch {
    return null;
  }
}
