import { blogPath, productPath, staticSitemapPages } from "@/components/pages/content/sitemap-utils";
import { loadSitemapData } from "@/lib/server/sitemap-data";
import { SITE_URL } from "@/lib/store-market";

// Built on each request, so a product or article added in the admin portal
// is listed without rebuilding the site.
export const dynamic = "force-dynamic";

const lastModified = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
};

/**
 * `/sitemap.xml` of this store: its fixed pages, every product on sale and
 * every published article, under the store's own address
 * (healthwithherbal.in or healthwithherbal.com, see `SITE_URL`).
 * @returns {Promise<import("next").MetadataRoute.Sitemap>}
 */
export default async function sitemap() {
  const { products, blogs } = await loadSitemapData();
  return [
    ...staticSitemapPages().map(({ path, changeFrequency, priority }) => ({
      url: `${SITE_URL}${path === "/" ? "" : path}`,
      changeFrequency,
      priority,
    })),
    ...products.map((product) => ({
      url: `${SITE_URL}${productPath(product.slug)}`,
      lastModified: lastModified(product.updatedAt),
      changeFrequency: "weekly",
      priority: 0.8,
    })),
    ...blogs.map((post) => ({
      url: `${SITE_URL}${blogPath(post.slug)}`,
      lastModified: lastModified(post.updatedAt),
      changeFrequency: "monthly",
      priority: 0.5,
    })),
  ];
}
