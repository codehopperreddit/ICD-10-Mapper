import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ICD Mapper — Map diagnoses to ICD-10 codes instantly",
  description:
    "Free tool to fuzzy-match free-text diagnoses or bulk CSVs to ICD-10-CM codes, in the browser or via API. No sign-up required.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
