import type { ApiError, BulkLookupResponse, IcdMatch } from "@icd-mapper/shared";
import { LOOKUP_BATCH } from "./bulk-csv";

const CONCURRENCY = 2;
const MAX_TRIES = 6;

/** Retrying won't help: the request is wrong or today's limit is used up. */
class PermanentError extends Error {}

/**
 * Look up every text that isn't in `matches` yet, adding results as they
 * arrive. After a failure or a cancel, calling it again carries on from there.
 */
export async function lookUpAll(
  texts: string[],
  matches: Map<string, IcdMatch | null>,
  onProgress: () => void,
  signal: AbortSignal
): Promise<void> {
  const todo = texts.filter((t) => !matches.has(t));
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (next < todo.length && !failed) {
      const batch = todo.slice(next, (next += LOOKUP_BATCH));
      try {
        const results = await lookUpBatch(batch, signal);
        batch.forEach((text, i) => matches.set(text, results[i] ?? null));
        onProgress();
      } catch (err) {
        failed = true;
        throw err;
      }
    }
  };
  // Wait for both workers, so none is still adding results after this returns.
  const outcomes = await Promise.allSettled(Array.from({ length: CONCURRENCY }, worker));
  const failure = outcomes.find((o) => o.status === "rejected");
  if (failure) throw failure.reason;
}

async function lookUpBatch(texts: string[], signal: AbortSignal): Promise<Array<IcdMatch | null>> {
  for (let attempt = 1; ; attempt++) {
    let retryAfter = 0;
    try {
      const res = await fetch("/api/bulk-map/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts }),
        signal,
      });
      if (res.ok) return ((await res.json()) as BulkLookupResponse).results;
      const body = (await res.json().catch(() => ({}))) as Partial<ApiError>;
      const message = body.message ?? `The server answered with an error (${res.status}).`;
      if (body.error === "daily_limit" || (res.status < 500 && res.status !== 429)) {
        throw new PermanentError(message);
      }
      retryAfter = Number(res.headers.get("retry-after")) || 0;
      if (attempt >= MAX_TRIES) throw new PermanentError(message);
    } catch (err) {
      if (signal.aborted || err instanceof PermanentError) throw err;
      if (attempt >= MAX_TRIES) {
        throw new Error("Couldn't reach the server. Check your connection and try again.");
      }
    }
    // 1, 2, 4, 8, 16 seconds, or as long as the rate limiter asks for.
    await wait(Math.max(retryAfter * 1000, 1000 * 2 ** (attempt - 1)), signal);
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
