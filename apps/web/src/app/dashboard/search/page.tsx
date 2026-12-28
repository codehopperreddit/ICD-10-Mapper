import { SearchBox } from "@/components/SearchBox";

export const metadata = {
  title: "Search ICD-10 codes — ICD Mapper",
  description:
    "Type a diagnosis in plain words and get matching ICD-10-CM codes with confidence scores and HCC categories. Free, no sign-up.",
};

export default function SearchPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">Single search</h1>
        <p className="mt-1 text-sm text-ink-600">
          Type a free-text diagnosis. We&apos;ll return the top ICD-10-CM matches with confidence scores.
        </p>
      </div>
      <SearchBox />
    </div>
  );
}
