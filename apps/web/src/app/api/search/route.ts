import { getEnv } from "@/lib/server/env";
import { resolveAuth } from "@/lib/server/auth";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { logUsage } from "@/lib/server/usage-log";
import { searchIcdCached } from "@/lib/server/search";
import { json, apiError } from "@/lib/server/respond";


export async function GET(req: Request): Promise<Response> {
  const env = getEnv();
  const auth = await resolveAuth(req, env);
  if (!auth) return apiError("unauthorized", "Sign in to use search.", 401);

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") ?? "5")));
  const valid = q.length > 0 && q.length <= 200;

  // Run the search alongside the rate-limit lookup instead of after it.
  const searching = valid ? searchIcdCached(env.DB, q, limit) : null;
  searching?.catch(() => undefined); // avoid an unhandled rejection if we bail out early

  const rl = await checkRateLimit(env, auth);
  const rlHeaders = {
    "X-RateLimit-Limit": String(rl.limit),
    "X-RateLimit-Remaining": String(rl.remaining),
    "X-RateLimit-Reset": String(rl.reset),
  };
  if (!rl.ok) {
    logUsage(env, auth, "/api/search", 429);
    return apiError(
      "rate_limited",
      `Daily quota of ${rl.limit} requests exceeded for tier '${auth.tier}'.`,
      429,
      rlHeaders
    );
  }

  if (!q) {
    logUsage(env, auth, "/api/search", 400);
    return apiError("bad_request", "Query 'q' is required.", 400, rlHeaders);
  }
  if (q.length > 200) {
    logUsage(env, auth, "/api/search", 400);
    return apiError("bad_request", "Query too long (max 200 chars).", 400, rlHeaders);
  }

  const { matches, cached } = await searching!;
  logUsage(env, auth, "/api/search", 200);
  return json({ query: q, matches, cached }, 200, rlHeaders);
}
