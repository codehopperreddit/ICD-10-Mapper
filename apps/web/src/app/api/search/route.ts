import type { SearchResponse } from "@icd-mapper/shared";
import { getEnv } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { searchIcd } from "@/lib/server/search";
import { json, apiError } from "@/lib/server/respond";

const SEARCH_CACHE_TTL = 60 * 60;

/** Free, no-auth search. Only burst-limited per IP. */
export async function GET(req: Request): Promise<Response> {
  const env = getEnv();

  const limited = await enforceRateLimit(env, req, "search");
  if (limited) return limited;

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") ?? "5") || 5));
  if (!q) return apiError("bad_request", "Query 'q' is required.", 400);
  if (q.length > 200) return apiError("bad_request", "Query too long (max 200 chars).", 400);

  const cacheKey = `search:${limit}:${q.toLowerCase()}`;
  const cached = await env.CACHE.get(cacheKey, "json");
  if (cached) {
    return json({ query: q, matches: cached as SearchResponse["matches"], cached: true });
  }

  const matches = await searchIcd(env.DB, q, limit);
  await env.CACHE.put(cacheKey, JSON.stringify(matches), { expirationTtl: SEARCH_CACHE_TTL });
  return json({ query: q, matches, cached: false });
}
