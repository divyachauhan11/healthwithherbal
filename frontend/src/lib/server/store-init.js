/**
 * Server-side load of `/store/init`, so the first HTML already contains the
 * announcements, menus and home page products instead of filling them in
 * after the browser has fetched them.
 *
 * Runs in server components only. A failure is not an error here: the page
 * is then rendered without store data and the browser loads it as before.
 */

import { STORE_MARKET, isOtherStoreData } from "@/lib/store-market";

/** Same API the `/api/*` rewrite proxies to (see next.config.ts). */
const API_SERVER_URL = (process.env.API_SERVER_URL || "http://127.0.0.1:4000/api").replace(/\/+$/, "");

/** How long page rendering may wait for the API before going on without it. */
const STORE_INIT_TIMEOUT_MS = 2500;

/**
 * @param {{includeBlogContent?: boolean}} [options] Article bodies are large
 *   and only the blog page needs them in the first HTML.
 * @returns {Promise<object|null>} The store payload, or null when the API did not answer in time.
 */
export async function loadStoreInit({ includeBlogContent = false } = {}) {
  try {
    const response = await fetch(`${API_SERVER_URL}/store/init`, {
      // The API keeps this payload in memory and rebuilds it after every
      // admin change, so asking it each time keeps the page in step.
      cache: "no-store",
      signal: AbortSignal.timeout(STORE_INIT_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || typeof data !== "object") return null;
    if (isOtherStoreData(data)) {
      console.error(
        `API_SERVER_URL points at the "${data.market}" store's API, but this site is built for the "${STORE_MARKET}" store.`,
      );
      return null;
    }
    if (includeBlogContent || !Array.isArray(data.blogs)) return data;
    return { ...data, blogs: data.blogs.map(({ content: _content, ...blog }) => blog) };
  } catch (error) {
    console.warn("Could not load store data on the server:", error?.message || error);
    return null;
  }
}
