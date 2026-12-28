# ICD Mapper

A free tool that maps free-text diagnoses (single queries or bulk CSVs) to
ICD-10-CM codes using SQLite FTS5 fuzzy search. No sign-up, login, API keys
or paywall — the only limit is per-IP rate limiting against abusive bursts.

Deployed entirely on Cloudflare:

| Layer       | Service                                          |
| ----------- | ------------------------------------------------ |
| Frontend    | Next.js 14 on Cloudflare Pages                   |
| API         | Next.js route handlers on Cloudflare Pages (edge)|
| Database    | Cloudflare D1 (SQLite + FTS5)                    |
| Storage     | Cloudflare R2                     |
| Cache       | Cloudflare KV                     |
| Rate limit  | Workers Rate Limiting (per IP)    |

## Project layout

```
.
├── apps/
│   └── web/            Next.js 14 on Cloudflare Pages — the single deployment.
│       ├── src/app/api/      API route handlers (search, bulk-map, admin)
│       ├── src/lib/server/   Server-only lib (D1 search, ingest, rate limit, ...)
│       ├── migrations/       D1 schema migrations
│       └── wrangler.toml      Pages config (D1 / KV / R2 bindings)
└── packages/
    └── shared/         Shared TS types and helpers
```

## Quick start

```bash
pnpm install

# 1. Provision Cloudflare resources (one-time) and paste the IDs into
#    apps/web/wrangler.toml ([[d1_databases]] / [[kv_namespaces]] / [[r2_buckets]]).
wrangler d1 create icd-mapper
wrangler kv namespace create CACHE
wrangler r2 bucket create icd-mapper-storage

# 2. Apply the D1 schema
pnpm db:migrate            # --remote ; pnpm db:migrate:local for local

# 3. Load the ICD-10-CM mappings
#    Upload the CMS "ICD-10-CM Codes, ESRD, CMS-HCC and RxHCC Models" CSV to
#    R2 under data/raw/, then trigger:
#       curl -X POST https://<host>/api/admin/ingest -H "Authorization: Bearer $ADMIN_TOKEN"
#    No cron — ingestion is admin-triggered.

# 4. Set the admin secret (the only secret; the rest of the app is public)
wrangler secret put ADMIN_TOKEN

# 5. Local dev
pnpm dev:web    # http://localhost:3000

# 6. Deploy (Cloudflare does this on every merge; see below)
pnpm build:web && pnpm deploy:checked
```

## Checks and deploys

```bash
pnpm typecheck
pnpm test           # unit tests, including searches on the full ICD-10-CM list
pnpm build:web
pnpm smoke:local    # starts the built site with a throwaway database and tests it
```

GitHub Actions runs all four on every pull request (`.github/workflows/ci.yml`).
To test a site that is already running: `node scripts/smoke.mjs <url>`.

A merge to `claude/icd-mapper-saas` makes Cloudflare run `pnpm build:web`, then
the deploy command, which should be `pnpm deploy:checked`. It uploads the new
version, tests it on its preview URL, sends traffic to it, tests it again, and
rolls back if that fails (`scripts/deploy.mjs`). Database migrations are not
applied automatically: apply them before merging code that needs them.

`/api/health` answers 200 when search works and 503 when it doesn't. Point an
uptime monitor at it.

## Usage limits

Everything is free and needs no account. Per-IP burst limits (configured under
`ratelimits` in `wrangler.jsonc`) only kick in on abusive traffic:

| Endpoint                          | Limit per IP            |
| --------------------------------- | ----------------------- |
| `/api/search`, `/api/public/search` | 120 requests / minute |
| `POST /api/bulk-map`              | 10 uploads / minute     |
| `POST /api/bulk-map/lookup`       | 240 requests / minute   |
| `/api/bulk-map/{jobId}` (status, download, delete) | 240 requests / minute |

The Bulk page reads the CSV in the browser (up to 10,000 rows, 100 columns and
10 MB) and sends only the diagnosis texts, 25 at a time, to the lookup route.
The upload API does the work in the background, which Cloudflare cuts off after
30 seconds, so it takes up to 500 rows. Bulk mapping stops for the day after 2.5
million D1 row reads, half the free plan's allowance, so it can't take search
down (`apps/web/src/lib/server/bulk-budget.ts`). Uploads
are never stored; results are deleted after 24 hours by an hourly cron
(`apps/web/worker.ts`). Over the limit, the API
returns `429` with a `Retry-After` header.

## License

UNLICENSED — proprietary.
