import type { BulkLookupResponse } from "@icd-mapper/shared";
import { LOOKUP_BATCH, MAX_TEXT_CHARS } from "@/lib/bulk-csv";
import { hasBulkBudget, recordBulkReads } from "@/lib/server/bulk-budget";
import { getEnv, getExecutionCtx } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { json, apiError, dailyLimitError } from "@/lib/server/respond";
import { searchTopMatches } from "@/lib/server/search";

/**
 * Best match for up to 25 diagnoses. The Bulk page calls this repeatedly, so
 * a file of any size is many short requests, each well inside the free plan's
 * per-request limits. Nothing is stored.
 */
export async function POST(req: Request): Promise<Response> {
  const env = getEnv();
  const limited = await enforceRateLimit(env, req, "bulk-lookup");
  if (limited) return limited;

  const body = (await req.json().catch(() => null)) as { texts?: unknown } | null;
  const texts = body?.texts;
  if (
    !Array.isArray(texts) ||
    texts.length === 0 ||
    texts.length > LOOKUP_BATCH ||
    !texts.every((t): t is string => typeof t === "string" && t.length <= MAX_TEXT_CHARS)
  ) {
    return apiError(
      "bad_request",
      `Expected JSON {"texts": [...]} with 1 to ${LOOKUP_BATCH} strings of up to ${MAX_TEXT_CHARS} characters.`,
      400
    );
  }

  try {
    if (!(await hasBulkBudget(env))) return dailyLimitError();
    const { results, rowsRead } = await searchTopMatches(env.DB, texts);
    getExecutionCtx().waitUntil(recordBulkReads(env, rowsRead));
    return json({ results } satisfies BulkLookupResponse);
  } catch (err) {
    console.error("bulk lookup failed", err);
    return apiError("search_failed", "Search is temporarily unavailable. Please try again.", 500);
  }
}
