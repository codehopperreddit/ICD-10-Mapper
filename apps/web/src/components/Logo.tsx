import Link from "next/link";
import { SiteMenu } from "./SiteMenu";

export function LogoMark({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-7 w-7 rounded-[10px]" : "h-9 w-9 rounded-xl";
  return (
    <span
      className={`flex ${box} items-center justify-center text-white`}
      style={{
        background: "linear-gradient(180deg,#5b8cff 0%,#2457ea 100%)",
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,.6), inset 0 -5px 10px rgba(10,30,120,.35), 0 6px 14px rgba(36,87,234,.3)",
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 12h4l3 8 4-16 3 8h2" />
      </svg>
    </span>
  );
}

export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-base font-extrabold tracking-tight text-ink-900 sm:text-lg">
      <LogoMark size={size} />
      <span>
        ICD<span className="text-brand-600">·</span>Mapper
      </span>
    </Link>
  );
}

/** Floating glass-pill site header shared by the marketing, docs and about pages. */
export function GlassNav({ maxWidth = "max-w-6xl" }: { maxWidth?: string }) {
  return (
    <div className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
      <div className={`relative mx-auto ${maxWidth}`}>
        <header className="glass-bar flex items-center justify-between gap-2 sm:gap-3 rounded-full py-2 pl-4 pr-2">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 text-sm font-semibold lg:flex">
            <Link href="/#features" className="rounded-full px-3.5 py-2 text-ink-700 transition hover:bg-white/70 hover:text-ink-900">Features</Link>
            <Link href="/#how" className="rounded-full px-3.5 py-2 text-ink-700 transition hover:bg-white/70 hover:text-ink-900">How it works</Link>
            <Link href="/docs" className="rounded-full px-3.5 py-2 text-ink-700 transition hover:bg-white/70 hover:text-ink-900">API docs</Link>
            <Link href="/about" className="rounded-full px-3.5 py-2 text-ink-700 transition hover:bg-white/70 hover:text-ink-900">About</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/bulk" className="btn-secondary hidden sm:inline-flex">Bulk CSV</Link>
            <Link href="/dashboard/search" className="btn-primary whitespace-nowrap px-4 sm:px-5">
              <span className="sm:hidden">App</span>
              <span className="hidden sm:inline">Open the app</span>
            </Link>
            <SiteMenu />
          </div>
        </header>
      </div>
    </div>
  );
}
