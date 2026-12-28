import { BulkUploader } from "@/components/BulkUploader";

export const metadata = {
  title: "Bulk CSV mapping — ICD Mapper",
  description:
    "Choose a CSV of diagnoses and download it with ICD-10-CM codes, descriptions, confidence scores and HCC categories added. Free, no sign-up.",
};

export default function BulkPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">Bulk CSV mapping</h1>
        <p className="mt-1 text-sm text-ink-600">
          Choose a CSV with a column of diagnoses, such as{" "}
          <code className="rounded-md bg-white/70 px-1.5 font-mono text-[13px]">diagnosis_text</code>. We&apos;ll add <code className="rounded-md bg-white/70 px-1.5 font-mono text-[13px]">icd10_code</code>,{" "}
          <code className="rounded-md bg-white/70 px-1.5 font-mono text-[13px]">icd10_description</code>,{" "}
          <code className="rounded-md bg-white/70 px-1.5 font-mono text-[13px]">confidence</code> and HCC category columns.
        </p>
      </div>
      <BulkUploader />
    </div>
  );
}
