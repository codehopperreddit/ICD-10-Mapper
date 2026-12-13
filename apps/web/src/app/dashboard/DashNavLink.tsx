"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function DashNavLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`pressable flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 font-semibold ${
        active
          ? "bg-white/80 text-ink-900 shadow-[inset_0_1px_0_#fff,0_4px_12px_rgba(31,58,120,.1)]"
          : "text-ink-600 hover:bg-white/50 hover:text-ink-900"
      }`}
    >
      <span className={active ? "text-brand-600" : "text-ink-500"}>{icon}</span>
      {children}
    </Link>
  );
}
