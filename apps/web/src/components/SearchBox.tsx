"use client";

import { useState } from "react";
import type { IcdMatch, SearchResponse } from "@icd-mapper/shared";
import { HccBadges } from "./HccBadges";
import { KeycapCode } from "./KeycapCode";
import { LiquidConfidence } from "./LiquidConfidence";

export function SearchBox() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<IcdMatch[] | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `HTTP ${res.status}`);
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

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="glass flex flex-col gap-2 rounded-[1.75rem] p-2 sm:flex-row sm:items-center">
        <label htmlFor="diagnosis-search" className="sr-only">Diagnosis</label>
        <input
          id="diagnosis-search"
          className="flex-1 bg-transparent px-4 py-3.5 text-base font-medium text-ink-900 placeholder-ink-400 focus:outline-none"
          placeholder="e.g. type 2 diabetes with neuropathy"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={200}
        />
        <button className="btn-primary rounded-[1.35rem] px-7 py-3.5 text-base" type="submit" disabled={loading || !q.trim()}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error && (
        <div className="card !bg-red-50/80 text-red-700">
          {error}
        </div>
      )}

      {results && results.length === 0 && (
        <div className="card text-ink-600">No matches found.</div>
      )}

      {results && results.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-white/70 text-left text-xs font-semibold uppercase tracking-wider text-ink-500">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Description</th>
                <th className="px-5 py-3.5">Chapter</th>
                <th className="px-5 py-3.5 text-right">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {results.map((m, i) => (
                <tr key={m.id} className="border-t border-white/60 transition hover:bg-white/30">
                  <td className="px-5 pb-4 pt-3"><KeycapCode code={m.code} index={i} /></td>
                  <td className="px-5 py-3 font-semibold text-ink-900">
                    {m.description}
                    <HccBadges hcc={m.hcc} />
                  </td>
                  <td className="px-5 py-3 text-ink-500">{m.chapter ?? "—"}</td>
                  <td className="px-5 py-3 text-right">
                    <LiquidConfidence value={m.confidence} className="ml-auto w-36" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
