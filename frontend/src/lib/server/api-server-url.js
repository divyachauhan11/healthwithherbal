/**
 * Base URL of the Express API for code that runs on the storefront's server.
 * `next.config.ts` works it out the same way for the `/api/*` rewrite.
 */

/** API used when `API_SERVER_URL` is not set: the one started by `npm run dev` in `backend/`. */
const DEFAULT_API_SERVER_URL = "http://127.0.0.1:4000/api";

/**
 * Every API route lives under `/api`, so an `API_SERVER_URL` given as a bare
 * address (`https://api.example.com`) is completed with it. Without this the
 * rewrite sends `/api/orders/…` to `/orders/…`, which the API does not have:
 * the store's own calls may still work (the browser can be pointed straight
 * at the API), but PayU's return after a payment is lost.
 * @param {string} [value] Value of `API_SERVER_URL`.
 * @returns {string} Base URL without a trailing slash.
 */
export function resolveApiServerUrl(value) {
  const url = String(value || DEFAULT_API_SERVER_URL).trim().replace(/\/+$/, "");
  return /^https?:\/\/[^/]+$/i.test(url) ? `${url}/api` : url;
}

export const API_SERVER_URL = resolveApiServerUrl(process.env.API_SERVER_URL);
