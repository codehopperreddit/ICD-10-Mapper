import type { IcdMatch } from "@icd-mapper/shared";
import { HccBadges } from "./HccBadges";
import { KeycapCode } from "./KeycapCode";
import { LiquidConfidence } from "./LiquidConfidence";

/** Search matches as rows that stack on phones, so the confidence is always visible. */
export function MatchList({ matches }: { matches: IcdMatch[] }) {
  return (
    <ul className="divide-y divide-white/60">
      {matches.map((m, i) => (
        <li
          key={m.id}
          className="flex flex-col gap-3 px-6 py-4 transition hover:bg-white/30 sm:flex-row sm:items-center sm:gap-6"
        >
          <div className="shrink-0 pb-1">
            <KeycapCode code={m.code} index={i} />
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-ink-900">{m.description}</p>
            {m.chapter && <p className="mt-0.5 text-xs text-ink-500">{m.chapter}</p>}
            <HccBadges hcc={m.hcc} />
          </div>
          <LiquidConfidence value={m.confidence} className="sm:w-36" />
        </li>
      ))}
    </ul>
  );
}
