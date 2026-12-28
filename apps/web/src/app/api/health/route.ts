import { getEnv } from "@/lib/server/env";
import { json } from "@/lib/server/respond";

export const dynamic = "force-dynamic";

/**
 * For uptime monitors and the deploy script. Runs a real full-text lookup, so
 * it fails when search would. `version` is the Worker version that answered.
 */
export async function GET(): Promise<Response> {
  const env = getEnv();
  const version = env.CF_VERSION_METADATA?.id ?? null;
  const headers = { "Cache-Control": "no-store" };
  try {
    const row = await env.DB.prepare(
      `SELECT c.code FROM icd10_fts f JOIN icd10_codes c ON c.id = f.rowid
       WHERE icd10_fts MATCH 'diabetes' LIMIT 1`
    ).first<{ code: string }>();
    if (!row) throw new Error("no codes loaded");
    return json({ ok: true, version }, 200, headers);
  } catch (err) {
    console.error("health check failed", err);
    return json({ ok: false, version }, 503, headers);
  }
}
