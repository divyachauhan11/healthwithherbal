/**
 * Pure helpers that pick and order the products and categories shown on the home page.
 */

import { parseProductBadges } from "@/components/pages/shared/product-utils";

/** Colour tone classes cycled through the featured category cards. */
export const CATEGORY_TONES = ["ochre", "green", "rose", "blue"];

/** Tabs of the "Fresh from the herbal shelf" section. */
export const SHELF_TABS = ["Latest", "Top rated", "Featured"];

/**
 * Names of the "concern" categories.
 * @param {Array<object>} categories
 * @returns {string[]}
 */
export const getConcernNames = (categories) =>
  categories
    .filter((c) => c && c.type === "concern")
    .map((c) => (typeof c === "string" ? c : c.name));

/**
 * Up to four featured parent categories, in navigation order.
 * @param {Array<object>} navigationCategories
 * @param {Array<string>} featuredCategoryIds
 * @returns {Array<object>}
 */
export function getFeaturedCategories(navigationCategories, featuredCategoryIds) {
  const featuredCategoryIdSet = new Set(featuredCategoryIds.map(String));
  return navigationCategories
    .filter(
      (category) =>
        category &&
        category.isParent &&
        featuredCategoryIdSet.has(String(category._id || category.id)),
    )
    .slice(0, 4);
}

/**
 * Four best-rated products (rating, then review count, then title).
 * @param {Array<object>} products
 * @returns {Array<object>}
 */
export const getBestsellers = (products) =>
  [...products]
    .sort((a, b) => {
      const ratingDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
      if (ratingDiff !== 0) return ratingDiff;
      const reviewDiff = (Number(b.reviews) || 0) - (Number(a.reviews) || 0);
      if (reviewDiff !== 0) return reviewDiff;
      return (a.title || "").localeCompare(b.title || "");
    })
    .slice(0, 4);

/** Number of products a herbal-shelf tab shows. */
const SHELF_SIZE = 4;

const timestamp = (value) => {
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(time) ? 0 : time;
};

/** Selection and ordering rule of each herbal-shelf tab. */
const SHELF_RULES = {
  // Newest first; products added together keep the higher (later) id first.
  Latest: (products) =>
    [...products].sort(
      (a, b) =>
        timestamp(b.createdAt) - timestamp(a.createdAt) ||
        (Number(b.id) || 0) - (Number(a.id) || 0),
    ),
  // Only products customers have rated, best first.
  "Top rated": (products) =>
    products
      .filter((product) => Number(product.rating) > 0)
      .sort(
        (a, b) =>
          (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
          (Number(b.reviews) || 0) - (Number(a.reviews) || 0),
      ),
  // Products the admin badged "Featured".
  Featured: (products) =>
    products.filter((product) =>
      parseProductBadges(product.badge).some((badge) => badge.toLowerCase() === "featured"),
    ),
};

/**
 * Up to four products for a herbal-shelf tab: the newest for "Latest", the
 * best rated (rated products only) for "Top rated" and the products badged
 * "Featured" for "Featured".
 * @param {Array<object>} products
 * @param {string} shelf One of {@link SHELF_TABS}.
 * @returns {Array<object>}
 */
export const getShelfProducts = (products, shelf) =>
  (SHELF_RULES[shelf] || SHELF_RULES.Latest)(products).slice(0, SHELF_SIZE);

/**
 * Herbal-shelf tabs that have at least one product to show, in
 * {@link SHELF_TABS} order. A tab with nothing in it (no rated products yet,
 * nothing badged "Featured") is left out rather than shown empty.
 * @param {Array<object>} products
 * @returns {string[]}
 */
export const getAvailableShelfTabs = (products) =>
  SHELF_TABS.filter((tab) => getShelfProducts(products, tab).length > 0);

/**
 * Products badged "new", or the first six when none are.
 * @param {Array<object>} products
 * @returns {Array<object>}
 */
export function getLaunchProducts(products) {
  if (!products || products.length === 0) return [];

  const newItems = products.filter(
    (p) => p.badge && p.badge.toLowerCase().includes("new"),
  );
  return newItems.length > 0 ? newItems : products.slice(0, 6);
}

/**
 * Normalise a brand record (or name) for the brand slider.
 * @param {string|object} b
 * @returns {{_id: string, name: string, slug: string, logoUrl: string, description: string}}
 */
export function toSliderBrand(b) {
  const name = typeof b === "string" ? b : b?.name || "";
  const slug =
    typeof b === "object" && b?.slug
      ? b.slug
      : name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const rawLogo =
    typeof b === "object"
      ? b?.logoUrl || b?.image || (Array.isArray(b?.images) && b.images.length > 0 ? b.images[0] : "")
      : "";

  const logoUrl = typeof rawLogo === "string" ? rawLogo.trim() : "";

  return {
    _id: typeof b === "object" ? b?._id : slug,
    name,
    slug,
    logoUrl: logoUrl || "",
    description: typeof b === "object" ? b?.description || "" : "",
  };
}
