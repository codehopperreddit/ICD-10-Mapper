import type { Env, RateLimiter } from "./env";
import { apiError } from "./respond";

/**
 * Per-IP burst protection. The service is free and needs no login, so the only
 * limit is against abusive request rates — normal use never hits it.
 *
 * Backed by Cloudflare's Workers Rate Limiting bindings (see `ratelimits` in
 * wrangler.jsonc for the actual numbers). Counters live in-memory at the edge,
 * so this adds no KV/D1 writes per request. When a binding is missing (e.g. a
 * local dev setup without it) the check fails open.
 */
export type LimitScope = "search" | "bulk" | "bulk-lookup";

/** Must match the `simple.period` values configured in wrangler.jsonc. */
const PERIOD_SECONDS = 60;

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export async function enforceRateLimit(
  env: Env,
  req: Request,
  scope: LimitScope
): Promise<Response | null> {
  const limiters: Record<LimitScope, RateLimiter | undefined> = {
    search: env.SEARCH_RATE_LIMITER,
    bulk: env.BULK_RATE_LIMITER,
    "bulk-lookup": env.BULK_LOOKUP_RATE_LIMITER,
  };
  const limiter = limiters[scope];
  if (!limiter) return null;

  try {
    const { success } = await limiter.limit({ key: `${scope}:${clientIp(req)}` });
    if (success) return null;
  } catch {
    // Never block real traffic because the limiter itself failed.
    return null;
  }

  return apiError(
    "rate_limited",
    "Too many requests. Please slow down and try again in a minute.",
    429,
    { "Retry-After": String(PERIOD_SECONDS) }
  );
}
