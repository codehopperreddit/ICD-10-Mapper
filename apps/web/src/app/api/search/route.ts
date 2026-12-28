import { getEnv } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { searchIcdCached } from "@/lib/server/search";
import { json, apiError } from "@/lib/server/respond";

/**
 * Free, no-auth search. Only burst-limited per IP.
 *
 * Results are cached in memory per Worker isolate (see searchIcdCached), not
 * in KV: a KV cache costs a read on every request and a write on every miss,
 * and the free plan allows only 1,000 KV writes a day. D1 answers these FTS
 * queries in about a millisecond, so KV added latency rather than saving it.
 */
export async function GET(req: Request): Promise<Response> {
  const env = getEnv();

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const limit = Math.min(
    20,
    Math.max(1, Math.floor(Number(url.searchParams.get("limit") ?? "5")) || 5)
  );
  const valid = q.length > 0 && q.length <= 200;

  // Start the search while the rate limiter decides, instead of after it.
  const searching = valid ? searchIcdCached(env.DB, q, limit) : null;
  searching?.catch(() => undefined); // no unhandled rejection if we return early

  const limited = await enforceRateLimit(env, req, "search");
  if (limited) return limited;

  if (!q) return apiError("bad_request", "Query 'q' is required.", 400);
  if (q.length > 200) return apiError("bad_request", "Query too long (max 200 chars).", 400);

  try {
    const { matches, cached } = await searching!;
    return json({ query: q, matches, cached });
  } catch (err) {
    console.error("search failed", err);
    return apiError("search_failed", "Search is temporarily unavailable. Please try again.", 500);
  }
}
