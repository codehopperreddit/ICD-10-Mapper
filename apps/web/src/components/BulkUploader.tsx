"use client";

import { useEffect, useRef, useState } from "react";
import type { BulkJob, BulkJobResponse, CreateBulkJobResponse } from "@icd-mapper/shared";

type Status = "idle" | "uploading" | "polling" | "done" | "error";

export function BulkUploader() {
  const [status, setStatus] = useState<Status>("idle");
  const [job, setJob] = useState<BulkJob | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onUpload(file: File) {
    setStatus("uploading");
    setError(null);
    setDownloadUrl(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/bulk-map", { method: "POST", body: fd });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `HTTP ${res.status}`);
      }
      const data = (await res.json()) as CreateBulkJobResponse;
      setJob(data.job);
      setStatus("polling");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setStatus("error");
    }
  }

  // Poll job status while it's queued/processing.
  useEffect(() => {
    if (status !== "polling" || !job) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/bulk-map/${job.id}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as BulkJobResponse;
        if (cancelled) return;
        setJob(data.job);
        if (data.job.status === "completed") {
          setDownloadUrl(data.downloadUrl);
          setStatus("done");
        } else if (data.job.status === "failed") {
          setError(data.job.error ?? "Job failed");
          setStatus("error");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Polling failed");
          setStatus("error");
        }
      }
    };
    const id = setInterval(tick, 2000);
    void tick();
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [status, job?.id]);

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {status === "uploading"
          ? "Uploading…"
          : status === "polling"
            ? "Upload received. Processing your CSV…"
            : status === "done"
              ? "Done. Your mapped CSV is ready to download."
              : ""}
      </p>
      <div className="card flex flex-col items-center gap-4 border-2 !border-dashed !border-brand-500/40 py-10 text-center">
        <span className="keycap keycap-sun h-14 w-14 !min-w-0 !p-0" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>
        </span>
        <div>
          <p className="text-lg font-bold text-ink-900">Map a whole CSV at once</p>
          <p className="mt-1 text-sm text-ink-600">Up to 10,000 rows. You&apos;ll get the same file back with codes added.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onUpload(file);
          }}
        />
        <button
          className="btn-primary"
          disabled={status === "uploading" || status === "polling"}
          onClick={() => inputRef.current?.click()}
        >
          {status === "uploading"
            ? "Uploading…"
            : status === "polling"
              ? `Processing (${job?.row_count ?? "?"} rows)…`
              : "Choose CSV"}
        </button>
        {job && (
          <p className="text-sm text-ink-600">
            Job <span className="font-mono">{job.id}</span> · status{" "}
            <span className="font-medium">{job.status}</span>
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="card !bg-red-50/80 text-red-700">{error}</div>
      )}

      {status === "done" && downloadUrl && (
        <div className="card !bg-emerald-50/70">
          <p className="font-semibold text-emerald-800">Done! Your mapped CSV is ready.</p>
          <a
            href={downloadUrl}
            className="btn-primary mt-3"
            download={`icd-mapper-${job?.id}.csv`}
          >
            Download CSV
          </a>
        </div>
      )}
    </div>
  );
}
