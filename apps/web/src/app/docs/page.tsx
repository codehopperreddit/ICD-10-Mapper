import { GlassNav } from "@/components/Logo";
import { TEMPLATE_PATH } from "@/lib/bulk-csv";
import { SITE_URL } from "@/lib/site";

export const metadata = {
  title: "API Docs — ICD Mapper",
  description: "REST API reference for the ICD Mapper service.",
};

// The API is served from the same origin as the site.
const API_URL = SITE_URL;

export default function DocsPage() {
  return (
    <main className="min-h-screen pb-16 text-ink-900">
      <GlassNav />
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="glass sticky top-24 space-y-1 rounded-3xl p-3 text-sm">
            <TocLink href="#overview">Overview</TocLink>
            <TocLink href="#auth">Authentication</TocLink>
            <TocLink href="#search">Search</TocLink>
            <TocLink href="#public-search">Public search</TocLink>
            <TocLink href="#bulk">Bulk CSV</TocLink>
            <TocLink href="#errors">Errors</TocLink>
            <TocLink href="#rate-limits">Rate limits</TocLink>
          </nav>
        </aside>

        <article className="glass-strong min-w-0 space-y-12 rounded-[2rem] p-6 sm:p-10">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink-900">API docs</h1>
          <Section id="overview" title="Overview">
            <p>
              ICD Mapper is a REST API for converting free-text clinical
              descriptions into ranked <strong>ICD-10-CM</strong> codes. The API
              is hosted on Cloudflare Workers and returns JSON over HTTPS.
            </p>
            <KeyVal label="Base URL" value={API_URL} mono />
            <KeyVal label="Content type" value="application/json" mono />
            <KeyVal label="Auth" value="None — free and open" />
          </Section>

          <Section id="auth" title="Authentication">
            <p>
              None. The API is free and open — no sign-up, no API key and no{" "}
              <code>Authorization</code> header. Just call the endpoints.
            </p>
          </Section>

          <Section id="search" title="Search — single query">
            <Endpoint method="GET" path="/api/search" />
            <p>Returns the top ICD-10-CM matches for a free-text diagnosis.</p>
            <ParamTable
              rows={[
                ["q", "string", "required", "Free-text diagnosis (max 200 chars)."],
                ["limit", "number", "optional", "1–20, default 5."],
              ]}
            />
            <Code label="Request">{`curl "${API_URL}/api/search?q=type+2+diabetes+with+neuropathy&limit=1"`}</Code>
            <Code label="Response 200">{`{
  "query": "type 2 diabetes with neuropathy",
  "matches": [
    {
      "id": 12345,
      "code": "E11.40",
      "description": "Type 2 diabetes mellitus with diabetic neuropathy, unspecified",
      "category": "E11",
      "chapter": "Ch 4: Endocrine, nutritional and metabolic diseases",
      "confidence": 1,
      "hcc": {
        "v24": [18],
        "v28": [37],
        "esrd_v21": [18, 75],
        "esrd_v24": [18],
        "rxhcc_v08": [30]
      }
    }
  ],
  "cached": false
}`}</Code>
            <p>
              <code>hcc</code> lists the CMS-HCC (V24, V28), ESRD and RxHCC
              risk-adjustment categories of the code. An empty list means the
              code has no category in that model. V28 is the current CMS-HCC
              model. V24 is a past model that CMS no longer publishes, so its
              list can also be empty for newer codes.
            </p>
          </Section>

          <Section id="public-search" title="Public search (alias)">
            <Endpoint method="GET" path="/api/public/search" />
            <p>
              Alias of <code>/api/search</code>, kept for backwards
              compatibility. Same parameters, response and limits.
            </p>
            <Code label="Request">{`curl "${API_URL}/api/public/search?q=essential+hypertension"`}</Code>
          </Section>

          <Section id="bulk" title="Bulk CSV mapping">
            <Endpoint method="POST" path="/api/bulk-map" />
            <p>
              Upload a CSV of up to 500 rows (multipart/form-data, field name{" "}
              <code>file</code>) containing a <code>diagnosis_text</code>{" "}
              column. Returns a job ID you can poll. For bigger files, use the{" "}
              <a href="/dashboard/bulk" className="font-semibold text-brand-700 underline">Bulk page</a>{" "}
              or send the diagnoses in batches to the lookup endpoint below. To see
              the format, download the{" "}
              <a href={TEMPLATE_PATH} download className="font-semibold text-brand-700 underline">CSV template</a>.
            </p>
            <Code label="Request">{`curl -X POST "${API_URL}/api/bulk-map" \\
  -F "file=@diagnoses.csv"`}</Code>
            <Code label="Response 202">{`{
  "job": {
    "id": "abc123",
    "status": "queued",
    "row_count": 425,
    "created_at": "2024-05-01T12:34:56Z"
  },
  "uploadInstructions": "Poll GET /api/bulk-map/abc123 for status."
}`}</Code>
            <Endpoint method="GET" path="/api/bulk-map/{jobId}" />
            <p>
              Poll for status. When <code>status</code> is <code>completed</code>,
              the response includes a <code>downloadUrl</code>. The job ID is
              unguessable and acts as the access token — anyone you share it
              with can download the result. Uploads are limited to 500 rows,
              100 columns and 10 MB.
            </p>
            <Endpoint method="DELETE" path="/api/bulk-map/{jobId}" />
            <p>
              Deletes the job and its result right away. Otherwise results expire
              after 24 hours. The uploaded file itself is never stored.
              In the result, cells that a spreadsheet would run as a formula
              start with an apostrophe.
            </p>
            <p>
              The output CSV adds <code>icd10_code</code>,{" "}
              <code>icd10_description</code>, <code>confidence</code>,{" "}
              <code>icd10_has_hcc</code> (yes or no, blank when no code was
              found) and one column per model: <code>icd10_hcc_v24</code>,{" "}
              <code>icd10_hcc_v28</code>, <code>icd10_hcc_esrd_v21</code>,{" "}
              <code>icd10_hcc_esrd_v24</code> and <code>icd10_rxhcc_v08</code>.
              Several categories in one model are separated by{" "}
              <code>;</code>. If your file already has a column with one of
              these names, it is kept and ours gets a number, such as{" "}
              <code>icd10_code_2</code>. Rows with more cells than the header
              are left without a code.
            </p>
            <Endpoint method="POST" path="/api/bulk-map/lookup" />
            <p>
              The best match for each of up to 25 diagnoses, in the same order,
              or <code>null</code> where nothing matched. Each text can be up to
              500 characters. Nothing is stored.
            </p>
            <Code label="Request">{`curl -X POST "${API_URL}/api/bulk-map/lookup" \\
  -H "Content-Type: application/json" \\
  -d '{"texts": ["asthma", "type 2 diabetes"]}'`}</Code>
            <Code label="Response 200">{`{
  "results": [
    { "code": "J45.909", "description": "Unspecified asthma, uncomplicated", "confidence": 0.85, ... },
    { "code": "E11.9", ... }
  ]
}`}</Code>
          </Section>

          <Section id="errors" title="Errors">
            <p>
              All errors return a JSON body with an <code>error</code> code and a
              human <code>message</code>. Common cases:
            </p>
            <TableScroll label="Error codes">
              <table className="w-full min-w-[26rem] text-sm">
                <thead className="border-b border-white/80 text-left text-xs uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="py-2">Status</th>
                    <th className="py-2">Error</th>
                    <th className="py-2">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/70">
                  <ErrRow code="400" name="bad_request" when="Missing/invalid query parameters or CSV columns." />
                  <ErrRow code="404" name="not_found" when="Unknown route, or a job that was deleted or has expired." />
                  <ErrRow code="413" name="bad_request" when="CSV upload exceeds 10 MB." />
                  <ErrRow code="413" name="too_many_rows" when="CSV has more than 500 data rows." />
                  <ErrRow code="413" name="too_many_columns" when="CSV has more than 100 columns." />
                  <ErrRow code="413" name="row_too_long" when="A CSV row is over 100,000 characters." />
                  <ErrRow code="400" name="unclosed_quote" when="A CSV cell starts with a quote that is never closed." />
                  <ErrRow code="503" name="daily_limit" when="Bulk mapping has used its share of the database for today. Resets at midnight UTC." />
                  <ErrRow code="429" name="rate_limited" when="Too many requests from your IP in the last minute." />
                </tbody>
              </table>
            </TableScroll>
          </Section>

          <Section id="rate-limits" title="Rate limits">
            <p>
              There are no daily quotas per user, but bulk mapping as a whole pauses until
              midnight UTC if it uses up its share of our database. To keep the service fast and free for
              everyone, requests are only throttled per IP when they arrive in
              abusive bursts:
            </p>
            <TableScroll label="Rate limits by endpoint">
              <table className="w-full min-w-[26rem] text-sm">
                <thead className="border-b border-white/80 text-left text-xs uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="py-2 pr-4">Endpoint</th>
                    <th className="py-2">Limit per IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/70">
                  <tr>
                    <td className="py-2 pr-4 font-mono text-ink-900">/api/search, /api/public/search</td>
                    <td className="py-2 text-ink-600">120 requests / minute (shared)</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-mono text-ink-900">POST /api/bulk-map</td>
                    <td className="py-2 text-ink-600">10 uploads / minute</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-mono text-ink-900">POST /api/bulk-map/lookup</td>
                    <td className="py-2 text-ink-600">240 requests / minute</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-mono text-ink-900">/api/bulk-map/&#123;jobId&#125;, /download</td>
                    <td className="py-2 text-ink-600">240 requests / minute (shared)</td>
                  </tr>
                </tbody>
              </table>
            </TableScroll>
            <p>
              Over the limit you get <code>429 rate_limited</code> with a{" "}
              <code>Retry-After</code> header in seconds. Back off and retry; the
              window resets within a minute.
            </p>
          </Section>
        </article>
      </div>
    </main>
  );
}

function TocLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="block rounded-2xl px-3 py-2 font-semibold text-ink-600 transition hover:bg-white/70 hover:text-ink-900"
    >
      {children}
    </a>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">{title}</h2>
      <div className="mt-4 space-y-4 text-ink-600">{children}</div>
    </section>
  );
}

function Endpoint({ method, path }: { method: string; path: string }) {
  const tone =
    method === "POST"
      ? "bg-emerald-100 text-emerald-800"
      : method === "DELETE"
        ? "bg-red-100 text-red-800"
        : "bg-brand-100 text-brand-700";
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/70 shadow-[inset_0_1px_0_#fff,0_2px_8px_rgba(31,58,120,.08)] px-4 py-3 font-mono text-sm">
      <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase ${tone}`}>
        {method}
      </span>
      <code className="text-ink-900">{path}</code>
    </div>
  );
}

/** Lets a wide table scroll inside its own box (by keyboard too) instead of widening the page. */
function TableScroll({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto">
      {children}
    </div>
  );
}

function ParamTable({ rows }: { rows: Array<[string, string, string, string]> }) {
  return (
    <TableScroll label="Parameters">
      <table className="w-full min-w-[26rem] text-sm">
        <thead className="border-b border-white/80 text-left text-xs uppercase tracking-wider text-ink-500">
          <tr>
            <th className="py-2 pr-4">Param</th>
            <th className="py-2 pr-4">Type</th>
            <th className="py-2 pr-4">Required</th>
            <th className="py-2">Description</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/70">
          {rows.map(([name, type, req, desc]) => (
            <tr key={name}>
              <td className="py-2 pr-4 font-mono text-ink-900">{name}</td>
              <td className="py-2 pr-4 text-ink-500">{type}</td>
              <td className="py-2 pr-4 text-ink-500">{req}</td>
              <td className="py-2 text-ink-600">{desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

function ErrRow({ code, name, when }: { code: string; name: string; when: string }) {
  return (
    <tr>
      <td className="py-2 pr-4 font-mono text-ink-900">{code}</td>
      <td className="py-2 pr-4 font-mono text-ink-500">{name}</td>
      <td className="py-2 text-ink-600">{when}</td>
    </tr>
  );
}

function Code({ label, children }: { label: string; children: string }) {
  return (
    <div className="glass-dark overflow-hidden rounded-2xl">
      <div className="border-b border-white/10 px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#a5b4d6]">
        {label}
      </div>
      <pre tabIndex={0} className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#eef2ff]">
        <code>{children}</code>
      </pre>
    </div>
  );
}

function KeyVal({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/70 shadow-[inset_0_1px_0_#fff,0_2px_8px_rgba(31,58,120,.08)] px-4 py-2 text-sm">
      <span className="w-24 shrink-0 text-xs uppercase tracking-wider text-ink-500">{label}</span>
      <span className={mono ? "min-w-0 break-words font-mono text-ink-900" : "text-ink-900"}>{value}</span>
    </div>
  );
}
