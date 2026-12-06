import Link from "next/link";
import { getEnv } from "@/lib/server/env";
import { getLoadedDataset } from "@/lib/server/dataset";

export const metadata = {
  title: "About — ICD Mapper",
  description: "What ICD Mapper is and which CMS ICD-10-CM data it currently uses.",
};

// Reads the live D1 row on each request so the note always matches the data.
export const dynamic = "force-dynamic";

const CMS_RISK_ADJUSTMENT =
  "https://www.cms.gov/medicare/payment/medicare-advantage-rates-statistics/risk-adjustment";

function formatUtc(ts: string | null): string | null {
  if (!ts) return null;
  const d = new Date(ts.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function AboutPage() {
  const dataset = await getLoadedDataset(getEnv());
  const loaded = formatUtc(dataset?.loadedAt ?? null);
  const checked = formatUtc(dataset?.checkedAt ?? null);

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-3">
          <Link href="/" className="text-lg font-bold tracking-tight">
            ICD<span className="text-brand-600">·</span>Mapper
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/docs" className="btn-secondary">API docs</Link>
            <Link href="/sign-up" className="btn-primary">Get started</Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-8 px-6 py-12">
        <section className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">About ICD Mapper</h1>
          <p className="text-slate-600">
            ICD Mapper matches free-text diagnoses to ICD-10-CM codes and shows their CMS-HCC,
            ESRD and RxHCC risk-adjustment categories, through the website or the API.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">Data source</h2>
          {dataset ? (
            <div className="mt-2 space-y-2 text-sm text-slate-600">
              <p>
                Codes and HCC mappings come from the CMS file{" "}
                {dataset.sourceUrl ? (
                  <a href={dataset.sourceUrl} className="font-medium text-brand-600 hover:underline">
                    {dataset.sourceFile}
                  </a>
                ) : (
                  <span className="font-medium text-slate-900">{dataset.sourceFile}</span>
                )}
                {loaded ? <>, loaded on {loaded}</> : null}.
              </p>
              <p>
                {dataset.codeCount != null ? <>{dataset.codeCount.toLocaleString("en-US")} codes</> : null}
                {dataset.paymentYears ? <> · payment-year flags for {dataset.paymentYears}</> : null}
                {checked ? <> · last checked for CMS updates on {checked}</> : null}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              Codes and HCC mappings come from the CMS ICD-10-CM mappings files.
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            We check the{" "}
            <a href={CMS_RISK_ADJUSTMENT} className="underline hover:text-slate-700">
              CMS risk adjustment page
            </a>{" "}
            weekly and load new releases automatically.
          </p>
        </section>
      </div>
    </main>
  );
}
