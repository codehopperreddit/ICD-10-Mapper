import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Makes Cloudflare bindings (D1/KV/R2) available during `next dev`. No-op in
// production builds.
initOpenNextCloudflareForDev();

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js puts inline scripts in prerendered pages, so nonces aren't an option
  // without rendering every page per request. Cloudflare injects the other two:
  // Rocket Loader (ajax.cloudflare.com) and Web Analytics.
  "script-src 'self' 'unsafe-inline' https://ajax.cloudflare.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Strict-Transport-Security is set for the whole domain in Cloudflare.
const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The web app must transpile our shared workspace package.
  transpilePackages: ["@icd-mapper/shared"],
  images: { unoptimized: true },
  poweredByHeader: false,
  // `next dev` needs eval and a websocket, which the policy blocks.
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
