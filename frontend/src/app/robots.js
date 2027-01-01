import { SITE_URL } from "@/lib/store-market";

/**
 * `/robots.txt` of this store: search engines may read the shop, and are
 * pointed at the sitemap; the admin portal, the API and the personal pages
 * are left out.
 * @returns {import("next").MetadataRoute.Robots}
 */
export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/account", "/checkout", "/order-confirmation", "/wishlist"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
