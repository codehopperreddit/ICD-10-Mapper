// Start the built Worker with an empty local database and no secrets, then
// smoke test it. Run `pnpm build:web` first. Nothing here touches Cloudflare.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSmoke } from "./smoke.mjs";

const PORT = process.env.SMOKE_PORT ?? "8788";
const url = `http://127.0.0.1:${PORT}`;
const state = mkdtempSync(join(tmpdir(), "icd-smoke-"));
const local = ["--local", "--persist-to", state];
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const wrangler = (...args) =>
  execFileSync("npx", ["wrangler", ...args], { env, stdio: ["ignore", "ignore", "inherit"] });

let server;
let failures = ["the Worker did not start"];
try {
  wrangler("d1", "migrations", "apply", "icd-mapper", ...local);
  wrangler("d1", "execute", "icd-mapper", ...local, "--file", "scripts/smoke-seed.sql");

  // Its own process group, so the workerd child is stopped too.
  server = spawn("npx", ["wrangler", "dev", ...local, "--port", PORT], {
    env,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));

  if (await started()) failures = await runSmoke(url);
  if (failures.length) console.log(`\nWorker log:\n${log.slice(-6_000)}`);
} finally {
  if (server?.exitCode === null) process.kill(-server.pid, "SIGTERM");
  rmSync(state, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nAll checks passed");
process.exit(failures.length ? 1 : 0);

/** Any HTTP answer counts, even a 500: judging it is the smoke test's job. */
async function started() {
  for (let i = 0; i < 60 && server.exitCode === null; i++) {
    try {
      await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(5_000) });
      return true;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  return false;
}
