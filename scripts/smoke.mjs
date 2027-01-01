// Smoke test: does a running copy of the site actually work?
//
//   node scripts/smoke.mjs <base-url>
//
// Used on every pull request (scripts/smoke-local.mjs) and around every deploy
// (scripts/deploy.mjs). It uploads one three-row CSV and deletes it afterwards.
import { pathToFileURL } from "node:url";

const PAGES = ["/", "/docs", "/about", "/privacy", "/dashboard/search", "/dashboard/bulk"];
const ATTEMPTS = 3;
const RETRY_MS = 2_000;
const REQUEST_TIMEOUT_MS = 15_000;
const BULK_TIMEOUT_MS = 45_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/**
 * Run every check against `baseUrl` and return the failures. With `version`,
 * first wait until that Worker version is the one answering.
 */
export async function runSmoke(baseUrl, { version } = {}) {
  const base = baseUrl.replace(/\/$/, "");

  async function get(path, init) {
    const res = await fetch(base + path, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return { res, body: await res.text() };
  }

  async function getJson(path, status = 200, init) {
    const { res, body } = await get(path, init);
    assert(res.status === status, `${path} returned ${res.status}, expected ${status}: ${body.slice(0, 200)}`);
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(`${path} did not return JSON: ${body.slice(0, 200)}`);
    }
  }

  const checks = [
    ...PAGES.map((path) => [
      `page ${path}`,
      async () => {
        const { res, body } = await get(path);
        assert(res.status === 200, `returned ${res.status}`);
        assert(body.includes("Mapper") && body.includes("</html>"), "is not the ICD Mapper page");
      },
    ]),
    [
      "styles and scripts load",
      async () => {
        const { body } = await get("/");
        const assets = [...new Set(body.match(/\/_next\/static\/[^"'\\ ]+?\.(?:css|js)/g) ?? [])];
        for (const type of [".css", ".js"]) {
          const path = assets.find((a) => a.endsWith(type));
          assert(path, `home page links no ${type} file`);
          const { res } = await get(path);
          assert(res.status === 200, `${path} returned ${res.status}`);
        }
      },
    ],
    [
      "search finds the right code",
      async () => {
        const { matches } = await getJson("/api/search?q=type+2+diabetes+with+neuropathy");
        const codes = matches.map((m) => m.code);
        assert(codes.includes("E11.40"), `expected E11.40, got ${codes.join(", ") || "nothing"}`);
        assert(Array.isArray(matches[0].hcc?.v28), "matches have no HCC categories");
      },
    ],
    [
      "code lookup",
      async () => {
        const { matches } = await getJson("/api/public/search?q=E11.40");
        assert(matches[0]?.code === "E11.40", `expected E11.40, got ${matches[0]?.code}`);
      },
    ],
    [
      "bad request gets a JSON error",
      async () => {
        const { error } = await getJson("/api/search", 400);
        assert(error === "bad_request", `error was ${error}`);
      },
    ],
    [
      "bulk lookup",
      async () => {
        const { results } = await getJson("/api/bulk-map/lookup", 200, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texts: ["E11.40", "zzqqxx", "type 2 diabetes with neuropathy"] }),
        });
        const codes = results.map((r) => r?.code ?? "").join(", ");
        assert(codes === "E11.40, , E11.40", `expected E11.40, nothing, E11.40; got ${codes}`);
      },
    ],
    [
      "CSV template downloads",
      async () => {
        const { res, body } = await get("/icd-mapper-template.csv");
        assert(res.status === 200, `returned ${res.status}`);
        assert(body.startsWith("row_id,diagnosis_text"), "is not the template");
      },
    ],
    ["bulk CSV job", () => bulkJob(getJson, get)],
  ];

  const failures = [];
  const run = async (name, check) => {
    for (let attempt = 1; ; attempt++) {
      try {
        await check();
        console.log(`  ok    ${name}`);
        return true;
      } catch (err) {
        if (attempt < ATTEMPTS) {
          await sleep(RETRY_MS);
          continue;
        }
        console.log(`  FAIL  ${name}: ${err.message}`);
        failures.push(`${name}: ${err.message}`);
        return false;
      }
    }
  };

  console.log(`Smoke test: ${base}`);
  await run("health", () => healthy(getJson, version));
  for (const [name, check] of checks) await run(name, check);
  return failures;
}

/** A new version takes a few seconds to reach every Cloudflare location. */
async function healthy(getJson, version) {
  const deadline = Date.now() + (version ? 20_000 : 0);
  for (;;) {
    const health = await getJson("/api/health");
    assert(health.ok === true, "not ok");
    if (!version || health.version === version) return;
    assert(Date.now() < deadline, `version ${health.version} is answering, expected ${version}`);
    await sleep(RETRY_MS);
  }
}

async function bulkJob(getJson, get) {
  const form = new FormData();
  const csv = "diagnosis_text,note\ntype 2 diabetes with neuropathy,a\nE11.40,b\ntype 2 diabetes,c\n";
  form.append("file", new Blob([csv], { type: "text/csv" }), "smoke.csv");
  const { job } = await getJson("/api/bulk-map", 202, { method: "POST", body: form });

  const path = `/api/bulk-map/${job.id}`;
  try {
    const deadline = Date.now() + BULK_TIMEOUT_MS;
    let state = await getJson(path);
    while (state.job.status !== "completed") {
      assert(state.job.status !== "failed", `job failed: ${state.job.error}`);
      assert(Date.now() < deadline, `job still ${state.job.status} after ${BULK_TIMEOUT_MS / 1000} s`);
      await sleep(1_000);
      state = await getJson(path);
    }
    const { res, body } = await get(`${path}/download`);
    assert(res.status === 200, `download returned ${res.status}`);
    const [header, ...rows] = body.trim().split(/\r?\n/);
    assert(header.includes("icd10_code"), `result has no icd10_code column: ${header}`);
    assert(rows.length === 3, `result has ${rows.length} rows, expected 3`);
    assert(rows[0].includes("E11.40"), `first row was not mapped to E11.40: ${rows[0]}`);
  } finally {
    await get(path, { method: "DELETE" }).catch(() => undefined);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.argv[2];
  if (!url) {
    console.error("usage: node scripts/smoke.mjs <base-url>");
    process.exit(2);
  }
  const failures = await runSmoke(url);
  process.exit(failures.length ? 1 : 0);
}
