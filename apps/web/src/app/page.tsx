import Link from "next/link";
import { PublicSearchDemo } from "@/components/PublicSearchDemo";
import { GlassNav, LogoMark } from "@/components/Logo";


export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-x-clip text-ink-900">
      <GlassNav />
      <Hero />
      <SocialProof />
      <Features />
      <HowItWorks />
      <CodeExample />
      <FreeForEveryone />
      <FinalCta />
      <Footer />
    </main>
  );
}

function Hero() {
  return (
    <section className="relative isolate">
      <div className="mx-auto max-w-6xl px-6 pb-12 pt-16 sm:pt-24">
        <div className="text-center">
          <div className="glass mx-auto inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,.18)]" />
            ICD-10-CM 2024 · 70,000+ codes · sub-100ms responses
          </div>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold leading-[1.04] tracking-[-0.035em] text-ink-900 sm:text-6xl">
            Map any diagnosis to the right
            <span className="bg-gradient-to-br from-brand-500 to-brand-900 bg-clip-text text-transparent">
              {" "}ICD-10 code{" "}
            </span>
            in milliseconds.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-ink-600">
            Drop in free-text diagnoses or upload a CSV. Get ranked ICD-10-CM codes back, every time —
            backed by SQLite FTS5 fuzzy search at the edge.
          </p>
        </div>

        <div className="mt-10">
          <PublicSearchDemo />
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 text-sm font-medium text-ink-600 sm:flex-row">
          <span className="inline-flex items-center gap-2">
            <CheckIcon /> 100% free
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="inline-flex items-center gap-2">
            <CheckIcon /> No sign-up or API key
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="inline-flex items-center gap-2">
            <CheckIcon /> No daily quotas
          </span>
        </div>
      </div>
    </section>
  );
}

function SocialProof() {
  return (
    <section className="px-6">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 text-center sm:grid-cols-4">
        <Stat value="70k+" label="ICD-10-CM codes indexed" />
        <Stat value="<100ms" label="Average search latency" />
        <Stat value="99.9%" label="Edge uptime (Cloudflare)" />
        <Stat value="10k" label="Rows per CSV upload" />
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="glass rounded-3xl px-4 py-6">
      <p className="text-3xl font-extrabold tracking-tight text-ink-900">{value}</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-500">{label}</p>
    </div>
  );
}

const KEYCAP_TONES = ["keycap-sky", "keycap-mint", "keycap-lilac", "keycap-sun", "keycap-peach", "keycap-sky"];

const FEATURES = [
  {
    title: "Edge-fast fuzzy search",
    body: "FTS5 over the full ICD-10-CM index, served from Cloudflare's global D1 replica. Typos and partial phrases still match.",
    Icon: BoltIcon,
  },
  {
    title: "Bulk CSV mapping",
    body: "Upload a CSV with a diagnosis_text column. Get a ranked CSV back in seconds with code, description, and confidence.",
    Icon: TableIcon,
  },
  {
    title: "Simple REST API",
    body: "No keys, no tokens — JSON in / JSON out. Drop it into your EHR, RCM workflow, or scribe pipeline.",
    Icon: ApiIcon,
  },
  {
    title: "Confidence scoring",
    body: "Every match comes with a normalized BM25 confidence so your team can flag low-trust rows for human review.",
    Icon: GaugeIcon,
  },
  {
    title: "HIPAA-friendly architecture",
    body: "Stateless edge workers, no PHI persisted beyond ephemeral CSV jobs.",
    Icon: ShieldIcon,
  },
  {
    title: "Built for developers",
    body: "Predictable JSON, 1-hour edge caching, and generous per-IP burst limits so scripts just work.",
    Icon: CodeIcon,
  },
];

function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-6 py-24">
      <div className="text-center">
        <p className="eyebrow">Features</p>
        <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
          Built for billing &amp; coding teams
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-base text-ink-600">
          Everything you need to turn free-text clinical descriptions into clean,
          billable ICD-10 codes — free, without a legacy enterprise suite.
        </p>
      </div>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <div
            key={f.title}
            className="group glass pressable rounded-3xl p-6"
          >
            <div className={`keycap ${KEYCAP_TONES[i % KEYCAP_TONES.length]} h-11 w-11 !min-w-0 !p-0 text-ink-900`} aria-hidden="true">
              <f.Icon />
            </div>
            <h3 className="mt-4 text-lg font-bold text-ink-900">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">{f.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  {
    n: "01",
    title: "Type or upload",
    body: "Search a single diagnosis from the UI, or upload a CSV with a `diagnosis_text` column.",
  },
  {
    n: "02",
    title: "We rank matches",
    body: "Our FTS5 index over ICD-10-CM 2024 returns the top candidates with normalized confidence scores.",
  },
  {
    n: "03",
    title: "Ship it to your stack",
    body: "Pull results via JSON API, download the enriched CSV, or copy codes into your billing tool.",
  },
];

function HowItWorks() {
  return (
    <section id="how">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            Three steps from text to ICD-10
          </h2>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div
              key={s.n}
              className="glass relative rounded-3xl p-6"
            >
              <span className="keycap keycap-sky !min-w-0 px-2.5 py-1 text-sm">{s.n}</span>
              <h3 className="mt-4 text-lg font-bold text-ink-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CodeExample() {
  const curl = `curl "https://icd-mapper.pages.dev/api/search?q=type+2+diabetes+with+neuropathy"`;

  const response = `{
  "query": "type 2 diabetes with neuropathy",
  "matches": [
    {
      "code": "E11.40",
      "description": "Type 2 diabetes mellitus with diabetic neuropathy, unspecified",
      "chapter": "Endocrine, nutritional and metabolic diseases",
      "confidence": 1.0
    },
    {
      "code": "E11.42",
      "description": "Type 2 diabetes mellitus with diabetic polyneuropathy",
      "chapter": "Endocrine, nutritional and metabolic diseases",
      "confidence": 0.87
    }
  ],
  "cached": false
}`;

  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div className="min-w-0">
          <p className="eyebrow">For developers</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            No API key. Predictable JSON.
          </h2>
          <p className="mt-4 text-base text-ink-600">
            Send a free-text query, get back ranked ICD-10-CM codes with confidence
            scores. No sign-up, no API key, no billing — just call the endpoint.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/docs" className="btn-primary">Read the API docs</Link>
            <Link href="/dashboard/search" className="btn-secondary">Try it in the browser</Link>
          </div>
          <ul className="mt-6 space-y-2 text-sm text-ink-600">
            <li className="flex items-start gap-2">
              <CheckIcon className="mt-0.5" /> JSON over HTTPS, CORS enabled
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon className="mt-0.5" /> Only rate-limited on abusive request bursts
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon className="mt-0.5" /> 1-hour edge cache on identical queries
            </li>
          </ul>
        </div>
        <div className="min-w-0 space-y-4">
          <CodeBlock label="Request" code={curl} />
          <CodeBlock label="Response" code={response} />
        </div>
      </div>
    </section>
  );
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  return (
    <div className="glass-dark overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-2.5">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </span>
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
        </div>
      </div>
      <pre tabIndex={0} className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FreeForEveryone() {
  const perks = [
    {
      title: "Unlimited everyday use",
      body: "No daily quotas. Search and map as much as you need — only abusive bursts (over 120 lookups a minute from one IP) are throttled.",
    },
    {
      title: "No account needed",
      body: "No sign-up, no login, no API key. Open the app or call the API directly.",
    },
    {
      title: "Bulk CSV included",
      body: "Upload CSVs of up to 10,000 rows and download the enriched file when it's done.",
    },
  ];

  return (
    <section id="free">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center">
          <p className="eyebrow">Free to use</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            Free for everyone. No paywall.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-ink-600">
            The full ICD-10-CM index, the bulk CSV pipeline, and the REST API —
            all free, on the same low-latency edge infrastructure.
          </p>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {perks.map((p) => (
            <div key={p.title} className="glass rounded-3xl p-7">
              <div className="flex items-center gap-2">
                <CheckIcon className="text-brand-600" />
                <h3 className="text-lg font-bold text-ink-900">{p.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-600">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand-600 via-brand-600 to-brand-900 p-10 text-center text-white shadow-[inset_0_1px_0_rgba(255,255,255,.5),0_30px_60px_rgba(29,92,242,.3)] sm:p-16">
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:20px_20px]" />
        <div className="relative">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Stop hand-coding. Start mapping.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-brand-50">
            Completely free. No account, no credit card, no API key — open the
            app and start mapping.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/dashboard/search"
              className="pressable rounded-full bg-white px-7 py-3 text-base font-bold text-brand-700 shadow-[inset_0_-4px_8px_rgba(29,92,242,.12),0_8px_20px_rgba(11,29,64,.2)]"
            >
              Open the app
            </Link>
            <Link
              href="/docs"
              className="pressable rounded-full bg-white/15 px-7 py-3 text-base font-bold text-white ring-1 ring-inset ring-white/40 backdrop-blur hover:bg-white/25"
            >
              Read the API docs
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="px-6 pb-8">
      <div className="glass mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 rounded-3xl px-6 py-5 text-sm text-ink-600 sm:flex-row">
        <div className="flex items-center gap-2">
          <LogoMark size="sm" />
          <span className="font-bold text-ink-900">
            ICD<span className="text-brand-600">·</span>Mapper
          </span>
          <span className="ml-2">© {new Date().getFullYear()}</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/docs" className="hover:text-ink-900">Docs</Link>
          <Link href="/about" className="hover:text-ink-900">About</Link>
          <Link href="/dashboard/search" className="hover:text-ink-900">App</Link>
          <span>Built on Cloudflare</span>
        </div>
      </div>
    </footer>
  );
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`text-emerald-500 ${className}`}
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />
    </svg>
  );
}
function TableIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </svg>
  );
}
function ApiIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m8 4-6 8 6 8M16 4l6 8-6 8M14 4l-4 16" />
    </svg>
  );
}
function GaugeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 14 8 10M3.5 14a9 9 0 1 1 17 0" />
      <circle cx="12" cy="14" r="1.5" />
    </svg>
  );
}
function ShieldIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
function CodeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />
    </svg>
  );
}
