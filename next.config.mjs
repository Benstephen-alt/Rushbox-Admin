import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
export default {
  ...(process.platform === "win32" || process.env.VERCEL ? {} : { output: "standalone" }),
  outputFileTracingRoot: root,
  turbopack: { root },
  // Lets a second local preview run beside an existing dev server.
  distDir: process.env.VERCEL ? ".next" : process.env.RUSHBOX_ADMIN_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), geolocation=(self), microphone=(self)",
          },
        ],
      },
    ];
  },
};
