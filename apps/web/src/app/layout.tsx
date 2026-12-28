import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Downloaded at build time and served from this site, so no request goes to Google.
// Not preloaded: that delays first paint on slow phones, and the fallback font is
// size-matched, so the swap barely moves anything.
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ICD Mapper — Map diagnoses to ICD-10 codes",
  description:
    "Free tool to match free-text diagnoses or bulk CSVs to ICD-10-CM codes, in the browser or via API. No sign-up required.",
  // "./" resolves to each page's own path.
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: "ICD Mapper",
    url: "./",
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "ICD Mapper: map a diagnosis to its ICD-10 code",
      },
    ],
  },
  twitter: { card: "summary_large_image" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
