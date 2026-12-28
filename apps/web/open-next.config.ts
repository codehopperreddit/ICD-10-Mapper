import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Serve prerendered pages from the build output instead of rendering them on
// every request. The "build:worker" script copies them into the assets with
// `populateCache`, because a plain `wrangler deploy` doesn't. This cache is
// read-only, so `revalidate` has no effect. Pages that read D1 stay dynamic and
// are cached in src/lib/server/page-cache.ts.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
