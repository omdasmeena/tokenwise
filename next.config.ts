import type { NextConfig } from "next";

// Static App Router pages include inline bootstrap scripts. Keep external
// sources same-origin and disallow event handlers and eval in production.
const policy = [
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  "frame-src 'none'", "form-action 'self'", "connect-src 'self'", "font-src 'self'",
  "img-src 'self' data:", "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'", "script-src-attr 'none'",
].join("; ");

// Display hints only. Route handlers enforce admission independently at runtime.
const publicForms = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production" &&
  process.env.TRUST_VERCEL_PROXY === "true" && process.env.PUBLIC_MUTATIONS_ENABLED === "true";
const nextConfig: NextConfig = {
  env: {
    SHOW_PUBLIC_FORMS: String(publicForms),
    SHOW_LOCAL_FIXTURES: String(!process.env.VERCEL),
    SHOW_REPORT_EMAIL: String(publicForms && process.env.REPORT_EMAIL_ENABLED === "true"),
  },
  poweredByHeader: false,
  async headers() {
    const privateHeaders = [{ key: "Referrer-Policy", value: "no-referrer" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=(), serial=(), hid=()",
          },
          // Development tooling needs eval and a live reload socket.
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Content-Security-Policy", value: policy }]
            : []),
        ],
      },
      { source: "/r/:path*", headers: privateHeaders },
      { source: "/api/:path*", headers: privateHeaders },
    ];
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
