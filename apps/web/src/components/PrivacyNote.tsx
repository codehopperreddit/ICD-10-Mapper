import Link from "next/link";

/** Short reminder shown beside every place people type or upload clinical text. */
export function PrivacyNote({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <p className={`text-xs text-ink-600 ${className}`}>
      Please leave out patient names, record numbers and other identifying details. {children}{" "}
      <Link href="/privacy" className="font-semibold text-brand-700 underline">
        Privacy
      </Link>
    </p>
  );
}
