"use client";

import { useEffect, useRef, useState } from "react";
import type { IcdMatch } from "@icd-mapper/shared";
import {
  MAX_FILE_BYTES,
  MAX_PAGE_ROWS,
  TEMPLATE_PATH,
  decodeCsv,
  describeCsvError,
  diagnosesIn,
  findDiagnosisColumn,
  isExcelFile,
  readBulkCsv,
  writeBulkCsv,
  type BulkInput,
  type BulkSummary,
} from "@/lib/bulk-csv";
import { lookUpAll } from "@/lib/bulk-lookup";
import { CsvError } from "@/lib/server/csv";
import { PrivacyNote } from "./PrivacyNote";

interface Job {
  fileName: string;
  csv: BulkInput;
  column: number;
  texts: string[];
  /** Results so far. Kept after a failure, so trying again carries on. */
  matches: Map<string, IcdMatch | null>;
}

type State =
  | { step: "idle" }
  | { step: "pick-column"; fileName: string; csv: BulkInput }
  | { step: "working"; job: Job; done: number }
  | { step: "stopped"; job: Job; done: number; error: string }
  | { step: "done"; fileName: string; url: string; summary: BulkSummary };

const n = (value: number) => value.toLocaleString("en-US");

/** The whole file stays in this tab; only diagnosis texts go to the server. */
export function BulkUploader() {
  const [state, setState] = useState<State>({ step: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const running = useRef<AbortController | null>(null);

  const url = state.step === "done" ? state.url : null;
  useEffect(() => (url ? () => URL.revokeObjectURL(url) : undefined), [url]);
  useEffect(() => () => running.current?.abort(), []);

  // Nothing is saved, so leaving the page loses the work.
  const wouldLoseWork =
    state.step === "working" || state.step === "stopped" || (state.step === "done" && !downloaded);
  useEffect(() => {
    if (!wouldLoseWork) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [wouldLoseWork]);

  async function onFile(file: File) {
    setError(null);
    setState({ step: "idle" });
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is over the 10 MB limit.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (isExcelFile(bytes)) {
        throw new Error("This is an Excel workbook. In Excel, choose Save As, pick CSV, and use that file.");
      }
      const csv = readBulkCsv(decodeCsv(bytes), MAX_PAGE_ROWS);
      if (csv.lines.length === 0) throw new Error("This file has no rows under its header.");
      const column = findDiagnosisColumn(csv.headers);
      if (column === -1) setState({ step: "pick-column", fileName: file.name, csv });
      else start(file.name, csv, column);
    } catch (err) {
      setError(
        err instanceof CsvError
          ? describeCsvError(err, MAX_PAGE_ROWS).message
          : err instanceof Error
            ? err.message
            : "Couldn't read this file."
      );
    }
  }

  function start(fileName: string, csv: BulkInput, column: number) {
    void run({ fileName, csv, column, texts: diagnosesIn(csv, column), matches: new Map() });
  }

  async function run(job: Job) {
    const controller = new AbortController();
    running.current = controller;
    const progress = () => {
      if (!controller.signal.aborted) setState({ step: "working", job, done: job.matches.size });
    };
    progress();
    try {
      await lookUpAll(job.texts, job.matches, progress, controller.signal);
      const { text, summary } = writeBulkCsv(job.csv, job.column, job.matches);
      // Excel needs the marker (BOM) to read accents as UTF-8.
      const blob = new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" });
      setDownloaded(false);
      setState({ step: "done", fileName: job.fileName, url: URL.createObjectURL(blob), summary });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({
        step: "stopped",
        job,
        done: job.matches.size,
        error: err instanceof Error ? err.message : "Something went wrong.",
      });
    }
  }

  function reset() {
    running.current?.abort();
    setState({ step: "idle" });
  }

  const busy = state.step === "working";

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {state.step === "working"
          ? "Looking up codes…"
          : state.step === "done"
            ? "Done. Your mapped CSV is ready to download."
            : ""}
      </p>
      <div
        className={`card flex flex-col items-center gap-4 border-2 !border-dashed py-10 text-center ${
          dragging && !busy ? "!border-brand-500 !bg-white/80" : "!border-brand-500/40"
        }`}
        onDragOver={(e) => {
          e.preventDefault(); // without this the browser opens the file instead
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file && !busy) void onFile(file);
        }}
      >
        <span className="keycap keycap-sun h-14 w-14 !min-w-0 !p-0" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>
        </span>
        <div>
          <p className="text-lg font-bold text-ink-900">Map a whole CSV at once</p>
          <p className="mt-1 text-sm text-ink-600">
            Drop a file here or choose one, up to {n(MAX_PAGE_ROWS)} rows. You&apos;ll get the same rows back with codes added.
          </p>
          <PrivacyNote className="mx-auto mt-3 max-w-md">
            Your file stays in this browser. Only the diagnosis text is sent, and we don&apos;t save it.
          </PrivacyNote>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.tsv,.txt,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be chosen again
            if (file) void onFile(file);
          }}
        />
        {!busy && (
          <>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-primary" onClick={() => inputRef.current?.click()}>
                Choose CSV
              </button>
              <a href={TEMPLATE_PATH} download className="btn-secondary">
                Download template
              </a>
            </div>
            <p className="max-w-md text-xs text-ink-600">
              In the template, replace the example rows with your own. Only the diagnosis_text column is
              required, and you can add other columns.
            </p>
          </>
        )}
        {state.step === "working" && (
          <div className="w-full max-w-md space-y-3">
            <Progress done={state.done} total={state.job.texts.length} />
            <p className="text-xs text-ink-600">Keep this tab open until it finishes.</p>
            <button type="button" className="btn-secondary" onClick={reset}>
              Cancel
            </button>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="card break-words !bg-red-50/80 text-red-700">{error}</div>
      )}

      {state.step === "pick-column" && (
        <ColumnPicker
          headers={state.csv.headers}
          onPick={(column) => start(state.fileName, state.csv, column)}
        />
      )}

      {state.step === "stopped" && (
        <div role="alert" className="card !bg-red-50/80 text-red-700">
          <p className="font-semibold">
            Stopped after {n(state.done)} of {n(state.job.texts.length)} diagnoses.
          </p>
          <p className="mt-1 text-sm">{state.error}</p>
          <button type="button" className="btn-primary mt-3" onClick={() => void run(state.job)}>
            Continue
          </button>
        </div>
      )}

      {state.step === "done" && (
        <div className="card !bg-emerald-50/70">
          <p className="font-semibold text-emerald-800">Done! Your mapped CSV is ready.</p>
          <Summary summary={state.summary} />
          <a
            href={state.url}
            className="btn-primary mt-4"
            download={`${state.fileName.replace(/\.[^.]*$/, "")}-mapped.csv`}
            onClick={() => setDownloaded(true)}
          >
            Download CSV
          </a>
        </div>
      )}
    </div>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Diagnoses looked up"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 overflow-hidden rounded-full bg-brand-500/15"
      >
        <div
          className="h-full rounded-full bg-brand-500 transition-[width]"
          style={{ width: `${total ? (done / total) * 100 : 100}%` }}
        />
      </div>
      <p className="mt-2 text-sm font-medium text-ink-900">
        {n(done)} of {n(total)} different diagnoses
      </p>
    </div>
  );
}

function ColumnPicker({ headers, onPick }: { headers: string[]; onPick: (column: number) => void }) {
  const [column, setColumn] = useState(0);
  return (
    <form
      className="card space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onPick(column);
      }}
    >
      <label htmlFor="diagnosis-column" className="block font-semibold text-ink-900">
        Which column has the diagnosis?
      </label>
      <div className="flex flex-wrap gap-3">
        <select
          id="diagnosis-column"
          className="min-w-0 max-w-full rounded-xl border border-ink-900/15 bg-white/80 px-3 py-2 text-sm text-ink-900"
          value={column}
          onChange={(e) => setColumn(Number(e.target.value))}
        >
          {headers.map((h, i) => (
            <option key={i} value={i}>
              {h.slice(0, 80) || `Column ${i + 1}`}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-primary">
          Map this column
        </button>
      </div>
    </form>
  );
}

function Summary({ summary: s }: { summary: BulkSummary }) {
  const extra = s.extraCellLines;
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-900">
      <li>
        {n(s.mapped)} of {n(s.rows)} rows got a code
        {s.lowConfidence > 0 && <>, {n(s.lowConfidence)} of them with confidence under 50%. Check those first</>}.
      </li>
      {s.noMatch > 0 && <li>{n(s.noMatch)} had no matching code.</li>}
      {s.blank > 0 && <li>{n(s.blank)} had no diagnosis.</li>}
      {extra.length > 0 && (
        <li>
          {n(extra.length)} left without a code because they have more cells than the header, usually from a comma
          that needs quotes around the cell: line{extra.length > 1 && "s"} {extra.slice(0, 10).join(", ")}
          {extra.length > 10 && " and more"}.
        </li>
      )}
    </ul>
  );
}
