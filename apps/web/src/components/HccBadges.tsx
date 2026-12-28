import type { HccCategories } from "@icd-mapper/shared";

const MODELS: Array<{ key: keyof HccCategories; label: string; title: string; always?: boolean }> = [
  // V28 and V24 are always listed, so a code dropped from V28 is easy to spot.
  { key: "v28", label: "HCC V28", title: "CMS-HCC model V28", always: true },
  { key: "v24", label: "HCC V24", title: "CMS-HCC model V24", always: true },
  { key: "rxhcc_v08", label: "RxHCC V08", title: "Part D RxHCC model V08" },
  { key: "esrd_v24", label: "ESRD V24", title: "ESRD HCC model V24" },
  { key: "esrd_v21", label: "ESRD V21", title: "ESRD HCC model V21" },
];

/** Risk-adjustment categories of a code, or a plain note when it has none. */
export function HccBadges({ hcc }: { hcc: HccCategories }) {
  if (MODELS.every((m) => hcc[m.key].length === 0)) {
    return <p className="mt-1.5 text-xs font-normal text-ink-500">No HCC category</p>;
  }
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-normal">
      {MODELS.filter((m) => m.always || hcc[m.key].length > 0).map((m) => {
        const values = hcc[m.key];
        return (
          <li key={m.key} title={m.title} className="whitespace-nowrap rounded-full bg-white/70 px-2.5 py-0.5 text-ink-500">
            {m.label}{" "}
            {values.length > 0 ? (
              <span className="font-mono font-bold text-ink-900">{values.join(", ")}</span>
            ) : (
              "none"
            )}
          </li>
        );
      })}
    </ul>
  );
}
