import type { NextConfig } from "next";

/** API used when `API_SERVER_URL` is not set: the one started by `npm run dev` in `backend/`. */
const DEFAULT_API_SERVER_URL = "http://127.0.0.1:4000/api";

/**
 * Base URL of the Express API that `/api/*` is proxied to.
 *
 * Next.js evaluates rewrites when the app is built (`next build`) or the dev
 * server starts, so a deployed site must have `API_SERVER_URL` in its build
 * environment; setting it only at `next start` has no effect.
 *
 * Every API route lives under `/api`, so a bare address
 * (`https://api.example.com`) is completed with it. Without this `/api/orders/…`
 * is sent to `/orders/…`, which the API does not have, and PayU's return
 * after a payment is lost. Keep in step with `src/lib/server/api-server-url.js`.
 */
function resolveApiServerUrl(value?: string): string {
  const url = String(value || DEFAULT_API_SERVER_URL).trim().replace(/\/+$/, "");
  return /^https?:\/\/[^/]+$/i.test(url) ? `${url}/api` : url;
}

const apiServerUrl = resolveApiServerUrl(process.env.API_SERVER_URL);

/** Headers sent with every page. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Google sign-in opens a popup that must be able to message this page back.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      // One address for the store: a browser keeps a separate sign-in for
      // `www.` and the bare domain, and the payment return always lands on
      // the bare domain.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.healthwithherbal.in" }],
        destination: "https://healthwithherbal.in/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/blog/:slug",
        destination: "/?page=blog&blog=:slug",
      },
      { source: "/blog", destination: "/?page=blog" },
      { source: "/shop", destination: "/?page=shop" },
      { source: "/wishlist", destination: "/?page=wishlist" },
      { source: "/info", destination: "/?page=info" },
      { source: "/checkout", destination: "/?page=checkout" },
      { source: "/account", destination: "/?page=account" },
      { source: "/order-confirmation", destination: "/?page=order-placed" },
      { source: "/product/:slug", destination: "/?page=product&product=:slug" },
      { source: "/pages/:slug", destination: "/?page=content&content=:slug" },
      {
        source: "/api/:path*",
        destination: `${apiServerUrl}/:path*`,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

export default nextConfig;
