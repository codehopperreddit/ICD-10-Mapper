"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Phone tab for switching between the app's pages. */
export function DashTab({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`chip inline-flex min-h-11 items-center whitespace-nowrap text-sm ${
        active ? "!bg-white !text-brand-700" : ""
      }`}
    >
      {children}
    </Link>
  );
}
