import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteMenu } from "@/components/SiteMenu";
import { DashNavLink } from "./DashNavLink";
import { DashTab } from "./DashTab";


const NAV = [
  { href: "/dashboard/search", label: "Search", icon: SearchIcon },
  { href: "/dashboard/bulk", label: "Bulk CSV", icon: TableIcon },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col gap-4 p-4 text-ink-900 md:flex-row md:p-5">
      <aside className="glass hidden w-64 shrink-0 flex-col gap-8 self-start rounded-3xl p-5 md:sticky md:top-5 md:flex">
        <Logo />
        <nav aria-label="App" className="flex flex-col gap-1 text-sm">
          {NAV.map((n) => (
            <DashNavLink key={n.href} href={n.href} icon={<n.icon />}>
              {n.label}
            </DashNavLink>
          ))}
        </nav>
        <Link
          href="/docs"
          className="pressable rounded-2xl bg-white/50 p-4 text-xs text-ink-600 shadow-[inset_0_1px_0_#fff] hover:bg-white/70"
        >
          <span className="block font-bold text-ink-900">API docs</span>
          <span className="mt-0.5 block">REST reference and code examples.</span>
        </Link>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="glass-bar sticky top-4 z-30 flex items-center justify-between gap-3 rounded-full py-2 pl-4 pr-2 md:top-5">
          <div className="md:hidden">
            <Logo size="sm" />
          </div>
          <span className="hidden items-center gap-2 text-sm font-semibold text-ink-600 md:inline-flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,.18)]" />
            Free · no sign-up required
          </span>
          <Link href="/docs" className="btn-secondary hidden lg:inline-flex">API docs</Link>
          <SiteMenu />
        </header>

        <nav aria-label="App" className="mt-3 flex flex-wrap gap-2 md:hidden">
          {NAV.map((n) => (
            <DashTab key={n.href} href={n.href}>
              {n.label}
            </DashTab>
          ))}
        </nav>

        <main className="mx-auto max-w-5xl px-1 py-8 sm:px-4">{children}</main>
      </div>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
function TableIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </svg>
  );
}
