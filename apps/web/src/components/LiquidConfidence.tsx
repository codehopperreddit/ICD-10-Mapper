/** Confidence score as a glossy liquid fill bar. */
export function LiquidConfidence({ value, className = "" }: { value: number; className?: string }) {
  const pct = Math.round(value * 100);
  const fill =
    pct >= 80
      ? "linear-gradient(90deg,#6ee7c8,#10b981)"
      : pct >= 50
        ? "linear-gradient(90deg,#fde68a,#f59e0b)"
        : "linear-gradient(90deg,#cbd5e1,#94a3b8)";
  return (
    <div className={`flex shrink-0 items-center gap-2.5 ${className}`}>
      <div className="liquid-track flex-1" role="presentation">
        <span className="liquid-fill" style={{ width: `${pct}%`, background: fill }} />
      </div>
      <span className="w-10 text-right font-mono text-xs font-bold text-ink-900">{pct}%</span>
    </div>
  );
}
