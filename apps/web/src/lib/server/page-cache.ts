import type { ExecutionContext } from "@cloudflare/workers-types";
import type { Env } from "./env";

/**
 * Short edge cache for the pages that read D1 on each request (the landing page
 * and About), so most visits skip rendering. The numbers they show can lag the
 * database by at most this long, on top of the KV cache in dataset.ts.
 */
const TTL_SECONDS = 10 * 60;
const CACHED_PATHS = new Set(["/", "/about"]);

type Handler = (req: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;

export async function withPageCache(
  req: Request,
  env: Env,
  ctx: ExecutionContext,
  render: Handler
): Promise<Response> {
  const url = new URL(req.url);
  const version = env.CF_VERSION_METADATA?.id;
  // Client-side navigations ask for the same path with an `rsc` header and get a different body.
  const cacheable =
    version && req.method === "GET" && !url.search && !req.headers.has("rsc") && CACHED_PATHS.has(url.pathname);
  if (!cacheable) return render(req, env, ctx);

  // Keyed by deployment: a page from an older one would link to scripts that no longer exist.
  const key = `${url.origin}${url.pathname}?v=${version}`;
  const cache = (caches as unknown as { default: Cache }).default;

  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return forBrowser(hit, "HIT");

  const res = await render(req, env, ctx);
  if (res.status !== 200) return res;

  const stored = new Response(res.clone().body, res);
  stored.headers.set("Cache-Control", `public, max-age=${TTL_SECONDS}`);
  stored.headers.delete("Vary");
  ctx.waitUntil(cache.put(key, stored).catch(() => undefined));
  return forBrowser(res, "MISS");
}

/** Browsers must re-check every time, for the same reason the key has a version. */
function forBrowser(res: Response, status: "HIT" | "MISS"): Response {
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "private, no-cache");
  out.headers.set("Vary", "rsc");
  out.headers.set("X-Page-Cache", status);
  return out;
}
