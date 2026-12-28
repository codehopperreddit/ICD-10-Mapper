import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { D1Database } from "@cloudflare/workers-types";
import type { IcdMatch } from "@icd-mapper/shared";
import { lookUpAll } from "@/lib/bulk-lookup";
import { hasBulkBudget, recordBulkReads } from "@/lib/server/bulk-budget";
import type { Env } from "@/lib/server/env";
import { searchIcdCached, searchTopMatches } from "@/lib/server/search";
import { createLocalD1 } from "./local-d1";

let db: D1Database;
beforeAll(() => {
  db = createLocalD1();
});

describe("searchTopMatches", () => {
  it("answers in order, with the same top match as a single search", async () => {
    const queries = ["asthma", "zzqqxx", "E11.40", "", "chest pain blorp", "Asthma"];
    const { results, rowsRead } = await searchTopMatches(db, queries);
    expect(results.map((r) => r?.code ?? null)).toEqual(["J45.909", null, "E11.40", null, expect.any(String), "J45.909"]);
    expect(rowsRead).toBeGreaterThan(0);
    for (const [i, q] of queries.entries()) {
      expect(results[i]).toEqual((await searchIcdCached(createLocalD1Once(), q, 1)).matches[0] ?? null);
    }
  });

  it("needs at most one D1 call per round", async () => {
    const batch = vi.spyOn(db, "batch");
    await searchTopMatches(db, Array.from({ length: 25 }, (_, i) => `knee pain blorp${i}`));
    expect(batch.mock.calls.length).toBeLessThanOrEqual(4);
    batch.mockRestore();
  });
});

let second: D1Database | undefined;
const createLocalD1Once = () => (second ??= createLocalD1());

describe("bulk budget", () => {
  it("creates its table, adds up reads and stops at the limit", async () => {
    const env = { DB: db } as unknown as Env;
    expect(await hasBulkBudget(env)).toBe(true);
    await recordBulkReads(env, 2_000_000);
    expect(await hasBulkBudget(env)).toBe(true);
    await recordBulkReads(env, 500_000);
    expect(await hasBulkBudget(env)).toBe(false);
  });
});

describe("lookUpAll", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const answer = (init?: RequestInit) =>
    Response.json({
      results: (JSON.parse(String(init?.body)) as { texts: string[] }).texts.map((t) => ({ code: t })),
    });
  const texts = Array.from({ length: 60 }, (_, i) => `t${i}`);

  it("waits out a 429 and finishes with every text matched to its own result", async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) =>
      ++calls === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "60" } }) : answer(init)
    );
    const matches = new Map<string, IcdMatch | null>();
    const done = lookUpAll(texts, matches, () => {}, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(61_000);
    await done;
    expect(texts.every((t) => matches.get(t)?.code === t)).toBe(true);
  });

  it("stops at the daily limit, and carries on from there next time", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) =>
      ++calls === 1
        ? answer(init)
        : Response.json({ error: "daily_limit", message: "Come back tomorrow" }, { status: 503 })
    );
    const matches = new Map<string, IcdMatch | null>();
    const { signal } = new AbortController();
    await expect(lookUpAll(texts, matches, () => {}, signal)).rejects.toThrow("Come back tomorrow");
    expect(matches.size).toBe(25);

    const sent: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      sent.push(...(JSON.parse(String(init?.body)) as { texts: string[] }).texts);
      return answer(init);
    });
    await lookUpAll(texts, matches, () => {}, signal);
    expect(sent).toHaveLength(35);
    expect(matches.size).toBe(60);
  });
});
