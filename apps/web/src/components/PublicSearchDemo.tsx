"use client";

import { useState } from "react";
import type { IcdMatch, SearchResponse } from "@icd-mapper/shared";
import { KeycapCode } from "./KeycapCode";
import { PrivacyNote } from "./PrivacyNote";
import { LiquidConfidence } from "./LiquidConfidence";

const EXAMPLES = [
  "type 2 diabetes with neuropathy",
  "acute myocardial infarction",
  "broken left wrist",
  "covid-19 pneumonia",
  "major depressive disorder, recurrent",
  "essential hypertension",
];

export function PublicSearchDemo() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<IcdMatch[] | null>(null);
  const [lastQuery, setLastQuery] = useState<string>("");

  async function runSearch(query: string) {
    const text = query.trim();
    if (!text) return;
    setLoading(true);
    setError(null);
    setLastQuery(text);
    try {
      const res = await fetch(
        `/api/public/search?q=${encodeURIComponent(text)}&limit=5`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Request failed (${res.status})`);
      }
      const data = (await res.json()) as SearchResponse;
      setResults(data.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runSearch(q);
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <form
        onSubmit={onSubmit}
        className="glass flex w-full flex-col gap-2 rounded-[1.75rem] p-2 sm:flex-row sm:items-center"
      >
        <label className="flex flex-1 items-center gap-3 px-4 text-ink-600">
          <span className="sr-only">Diagnosis</span>
          <SearchIcon />
          <input
            className="w-full bg-transparent py-3.5 text-base font-medium text-ink-900 placeholder-ink-400 focus:outline-none"
            placeholder="Describe a diagnosis, e.g. type 2 diabetes with neuropathy"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={200}
            autoComplete="off"
          />
        </label>
        <button
          type="submit"
          className="btn-primary rounded-[1.35rem] px-7 py-3.5 text-base"
          disabled={loading || !q.trim()}
        >
          {loading ? "Searching…" : "Map to ICD-10"}
        </button>
      </form>
      <PrivacyNote className="mt-3 px-4 text-center" />

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-ink-600">
        <span>Try:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setQ(ex);
              void runSearch(ex);
            }}
            className="chip"
          >
            {ex}
          </button>
        ))}
      </div>

      {(results || error || loading) && (
        <div className="glass mt-6 overflow-hidden rounded-[1.75rem] text-left">
          <div className="flex items-center justify-between border-b border-white/70 px-6 py-3.5 text-xs">
            <span className="font-semibold text-ink-600">
              {loading ? "Searching…" : lastQuery ? `Results for "${lastQuery}"` : "Results"}
            </span>
            {results && results.length > 0 && !loading && (
              <span className="hidden font-mono text-ink-500 sm:inline">tap a code to copy</span>
            )}
          </div>

          {loading && (
            <div className="space-y-2 p-5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-2xl bg-white/60"
                />
              ))}
            </div>
          )}

          {error && !loading && (
            <div className="p-6 text-sm text-red-700">
              <p className="font-semibold">Couldn&apos;t complete the search</p>
              <p className="mt-1 text-red-600">{error}</p>
            </div>
          )}

          {!loading && !error && results && results.length === 0 && (
            <div className="p-8 text-center text-sm text-ink-600">
              No matches found. Try a more specific clinical description.
            </div>
          )}

          {!loading && !error && results && results.length > 0 && (
            <ul className="divide-y divide-white/60">
              {results.map((m, i) => (
                <li
                  key={m.id}
                  className="flex flex-col gap-3 px-6 py-4 transition hover:bg-white/30 sm:flex-row sm:items-center sm:gap-6"
                >
                  <div className="shrink-0 pb-1">
                    <KeycapCode code={m.code} index={i} />
                  </div>
                  <div className="flex-1 text-sm">
                    <p className="font-semibold text-ink-900">{m.description}</p>
                    {m.chapter && (
                      <p className="mt-0.5 text-xs text-ink-500">{m.chapter}</p>
                    )}
                  </div>
                  <LiquidConfidence value={m.confidence} className="sm:w-36" />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-ink-500"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
