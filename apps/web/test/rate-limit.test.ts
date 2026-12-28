import { describe, expect, it } from "vitest";
import type { Env } from "@/lib/server/env";
import { enforceRateLimit } from "@/lib/server/rate-limit";

const req = new Request("https://example.com/api/search?q=x", {
  headers: { "cf-connecting-ip": "203.0.113.7" },
});

function envWith(limit: (o: { key: string }) => Promise<{ success: boolean }>): Env {
  return { SEARCH_RATE_LIMITER: { limit } } as unknown as Env;
}

describe("enforceRateLimit", () => {
  it("lets a caller under the limit through, counted by IP", async () => {
    let key = "";
    const env = envWith(async (o) => {
      key = o.key;
      return { success: true };
    });
    expect(await enforceRateLimit(env, req, "search")).toBeNull();
    expect(key).toContain("203.0.113.7");
  });

  it("answers 429 with Retry-After over the limit", async () => {
    const res = await enforceRateLimit(envWith(async () => ({ success: false })), req, "search");
    expect(res?.status).toBe(429);
    expect(res?.headers.get("Retry-After")).toBe("60");
    expect(await res?.json()).toMatchObject({ error: "rate_limited" });
  });

  it("lets traffic through when the limiter is missing or broken", async () => {
    expect(await enforceRateLimit({} as Env, req, "search")).toBeNull();
    const broken = envWith(async () => {
      throw new Error("down");
    });
    expect(await enforceRateLimit(broken, req, "search")).toBeNull();
  });
});
