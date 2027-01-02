/**
 * Server-side load of the product and article addresses listed in
 * `/sitemap.xml`. Runs in route handlers only.
 */
import { API_SERVER_URL } from "./api-server-url";

/** How long the sitemap may wait for the API. */
const SITEMAP_TIMEOUT_MS = 8000;

const entries = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((item) => item && item.slug)
    .map((item) => ({ slug: String(item.slug), updatedAt: item.updatedAt || null }));

/**
 * @returns {Promise<{products: Array<{slug: string, updatedAt: string|null}>,
 *   blogs: Array<{slug: string, updatedAt: string|null}>}>}
 *   Empty lists when the API did not answer, so the sitemap still lists the fixed pages.
 */
export async function loadSitemapData() {
  try {
    const response = await fetch(`${API_SERVER_URL}/store/sitemap`, {
      cache: "no-store",
      signal: AbortSignal.timeout(SITEMAP_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`API answered ${response.status}`);
    const data = await response.json();
    return { products: entries(data?.products), blogs: entries(data?.blogs) };
  } catch (error) {
    console.warn("Could not load product and article addresses for the sitemap:", error?.message || error);
    return { products: [], blogs: [] };
  }
}
