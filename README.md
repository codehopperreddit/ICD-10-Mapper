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

# 6. Deploy (single Pages project)
pnpm deploy:web
```

## Usage limits

Everything is free and needs no account. Per-IP burst limits (configured under
`ratelimits` in `wrangler.jsonc`) only kick in on abusive traffic:

| Endpoint                          | Limit per IP            |
| --------------------------------- | ----------------------- |
| `/api/search`, `/api/public/search` | 120 requests / minute |
| `POST /api/bulk-map`              | 10 uploads / minute     |
| `/api/bulk-map/{jobId}` (status, download, delete) | 240 requests / minute |

Bulk CSVs are capped at 10,000 rows, 100 columns and 10 MB per upload. Uploads
are never stored; results are deleted after 24 hours by an hourly cron
(`apps/web/worker.ts`). Over the limit, the API
returns `429` with a `Retry-After` header.

## License

UNLICENSED — proprietary.
