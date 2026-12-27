import type { NextConfig } from "next";

/** Browser security headers for every page and API route. */
const securityHeaders = [
  // only ever load chvhost.com over HTTPS (1 year). Subdomains are left out on purpose until all are on HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // no one may show the site inside a frame (stops clickjacking on login, checkout and pay buttons)
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  // Lets a production build live beside the dev server's .next folder (e.g. NEXT_DIST_DIR=.next-prod).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  experimental: {
    // Reuse the client-side router cache for dynamic pages briefly, so going back to a
    // recently opened admin section is instant. Server actions call revalidatePath("/admin", "layout")
    // which clears this cache, so edits still show immediately.
    staleTimes: { dynamic: 15 },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
