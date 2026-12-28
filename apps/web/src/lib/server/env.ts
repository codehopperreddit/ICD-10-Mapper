import { getCloudflareContext } from "@opennextjs/cloudflare";
import type {
  D1Database,
  KVNamespace,
  R2Bucket,
  ExecutionContext,
} from "@cloudflare/workers-types";

/**
 * Cloudflare bindings + secrets available to the Worker (Next.js route handlers
 * and server components, via OpenNext). Bindings are declared in the root
 * wrangler.jsonc; secrets are set via the Cloudflare dashboard or
 * `wrangler secret put`.
 */
export interface Env {
  // Bindings
  DB: D1Database;
  CACHE: KVNamespace;
  STORAGE: R2Bucket;

  /** Per-IP burst limiters (Workers Rate Limiting). Optional so local dev fails open. */
  SEARCH_RATE_LIMITER?: RateLimiter;
  BULK_RATE_LIMITER?: RateLimiter;
  BULK_LOOKUP_RATE_LIMITER?: RateLimiter;
  JOB_RATE_LIMITER?: RateLimiter;

  /** Which deployed version is running; also keys cached pages (page-cache.ts). Optional so `next dev` works without it. */
  CF_VERSION_METADATA?: { id: string };

  // Vars
  INGEST_R2_PREFIX?: string;

  // Secrets
  /** Bearer token required by the admin-only routes (POST /api/admin/ingest). */
  ADMIN_TOKEN?: string;
}

/** Workers Rate Limiting binding. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Access Cloudflare bindings from within a route handler / server component. */
export function getEnv(): Env {
  return getCloudflareContext().env as unknown as Env;
}

/** Cloudflare ExecutionContext — use `ctx.waitUntil(...)` for background work. */
export function getExecutionCtx(): ExecutionContext {
  return getCloudflareContext().ctx as unknown as ExecutionContext;
}

