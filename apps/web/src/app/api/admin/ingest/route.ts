import { getEnv } from "@/lib/server/env";
import type { Env } from "@/lib/server/env";
import { ingestLatest, findLatestCsv, DEFAULT_INGEST_PREFIX } from "@/lib/server/ingest";
import { json, apiError } from "@/lib/server/respond";

/**
 * Ingestion is the one non-public operation. It requires
 * `Authorization: Bearer <ADMIN_TOKEN>`, where ADMIN_TOKEN is a Worker secret
 * (`wrangler secret put ADMIN_TOKEN`). With no secret set, the route is disabled.
 */
function requireAdmin(req: Request): Response | Env {
  const env = getEnv();
  const expected = env.ADMIN_TOKEN;
  if (!expected) return apiError("forbidden", "Admin access is not configured.", 403);

  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || !safeEqual(token, expected)) {
    return apiError("unauthorized", "Valid admin token required.", 401);
  }
  return env;
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

// GET /api/admin/ingest — what would be ingested next + recent run history.
export async function GET(req: Request): Promise<Response> {
  const env = requireAdmin(req);
  if (env instanceof Response) return env;

  const prefix = env.INGEST_R2_PREFIX ?? DEFAULT_INGEST_PREFIX;
  const head = await findLatestCsv(env, prefix);
  const { results } = await env.DB.prepare(
    `SELECT id, r2_key, etag, size_bytes, row_count, inserted, updated,
            status, trigger, error, started_at, completed_at
     FROM icd_imports
     ORDER BY id DESC
     LIMIT 20`
  ).all();

  return json({
    latest: head
      ? { key: head.key, etag: head.etag, size: head.size, uploaded: head.uploaded.toISOString() }
      : null,
    prefix,
    imports: results ?? [],
  });
}

// POST /api/admin/ingest?force=1 — run the R2 → D1 load now.
export async function POST(req: Request): Promise<Response> {
  const env = requireAdmin(req);
  if (env instanceof Response) return env;

  const force = new URL(req.url).searchParams.get("force");
  try {
    const result = await ingestLatest(env, {
      trigger: "manual",
      force: force === "1" || force === "true",
    });
    return json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return apiError("ingest_failed", message, 500);
  }
}
