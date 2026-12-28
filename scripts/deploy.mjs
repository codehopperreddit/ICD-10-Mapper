// Deploy, but only if it works. Cloudflare's build runs this in place of
// `wrangler deploy`, after `pnpm build:web`:
//
//   1. Upload the new version. It gets a preview URL and no visitors.
//   2. Smoke test the preview, which uses the real bindings and secrets.
//   3. Send all traffic to it.
//   4. Smoke test the live Worker, and roll back if that fails.
//
// Cron schedules are not versioned, so a rollback leaves the new ones in place.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSmoke } from "./smoke.mjs";

const output = join(mkdtempSync(join(tmpdir(), "icd-deploy-")), "wrangler.ndjson");

function wrangler(args, options = {}) {
  console.log(`\n$ wrangler ${args.join(" ")}`);
  return execFileSync("npx", ["wrangler", ...args], { stdio: "inherit", ...options });
}

function fail(message, failures = []) {
  console.error(`\n${message}`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

/** The version serving all traffic now, i.e. what to go back to. */
function liveVersion() {
  const json = wrangler(["deployments", "status", "--json"], {
    stdio: ["ignore", "pipe", "inherit"],
    encoding: "utf8",
  });
  const { versions } = JSON.parse(json);
  return versions.reduce((a, b) => (b.percentage > a.percentage ? b : a)).version_id;
}

const previous = liveVersion();
console.log(`Live version: ${previous}`);

wrangler(["versions", "upload"], { env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: output } });
const upload = readFileSync(output, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .find((entry) => entry.type === "version-upload");
const { version_id: version, preview_url: preview } = upload ?? {};
if (!version || !preview) {
  fail("No preview URL, so the new version can't be tested. Turn on Preview URLs for this Worker. The live site is unchanged.");
}

const previewFailures = await runSmoke(preview, { version });
if (previewFailures.length) {
  fail(`Not deployed: version ${version} failed its checks. The live site is unchanged.`, previewFailures);
}

// <version prefix>-<worker>.<account>.workers.dev → <worker>.<account>.workers.dev
const live = preview.replace(/^https:\/\/[0-9a-f]+-/, "https://");
let liveFailures;
try {
  wrangler(["versions", "deploy", `${version}@100%`, "--yes"]);
  wrangler(["triggers", "deploy"]);
  liveFailures = await runSmoke(live, { version });
} catch (err) {
  liveFailures = [err.message];
}
if (liveFailures.length) {
  wrangler(["rollback", previous, "--yes", "--message", `Automatic: ${version} failed its live checks`]);
  fail(`Rolled back to ${previous}: version ${version} failed its live checks.`, liveFailures);
}
console.log(`\nDeployed ${version}`);
