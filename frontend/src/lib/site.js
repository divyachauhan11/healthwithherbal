/**
 * Where this store is served from.
 */

/** Domain of the store, as written in its policies. */
export const SITE_DOMAIN = "healthwithherbal.in";

/**
 * Public address of the store, without a trailing slash; used by the sitemap
 * and robots.txt. `NEXT_PUBLIC_SITE_URL` replaces the default when the store
 * is served from another address (a staging site, for example).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || `https://${SITE_DOMAIN}`).replace(/\/+$/, "");
