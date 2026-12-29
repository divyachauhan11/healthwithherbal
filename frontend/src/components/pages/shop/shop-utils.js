/**
 * Pure helpers for the shop page: filter options, counts, filtering and sorting.
 */

import { groupedMoney } from "@/lib/money";
import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/** Sort options of the results toolbar. */
export const SHOP_SORT_OPTIONS = ["Featured", "Price: Low to high", "Price: High to low", "Top rated", "Newest"];

/** Menu selections represent a facet; only general searches initialize q. */
export function getInitialShopFilters(view, initialTerm = "") {
  const facetView = view === "Brands" || view === "Shop by Concern";
  return {
    term: facetView ? "" : initialTerm,
    selectedFacet: facetView ? initialTerm : "",
  };
}

/** API `sort` value of each toolbar option. */
const SORT_PARAMS = {
  "Featured": "featured",
  "Price: Low to high": "price_asc",
  "Price: High to low": "price_desc",
  "Top rated": "rating",
  "Newest": "newest",
};

/**
 * Query identifying the catalogue view alone (no sidebar filters, search or
 * sort); used to ask the API for that view's facet counts.
 * @param {{view?: string, selectedFacet?: string, categoryViewNames?: string[]|null}} view
 * @returns {string}
 */
export function buildShopViewQuery({ view, selectedFacet = "", categoryViewNames = [] }) {
  const params = new URLSearchParams();
  params.set("view", view || "All Products");
  if (selectedFacet) params.set("facet", selectedFacet);
  (categoryViewNames || []).forEach((value) => params.append("viewCategory", value));
  return params.toString();
}

/**
 * Slider step for a price range: fine for a narrow range, coarser for a wide one.
 * Dollar prices span a much smaller range than rupee prices, so the
 * international store has a one-dollar step for narrow ranges.
 * @param {number} span Highest minus lowest price.
 * @returns {number}
 */
export const priceStep = (span) =>
  IS_INTERNATIONAL_STORE && span <= 100 ? 1 : span <= 500 ? 5 : span <= 2000 ? 10 : span <= 10000 ? 50 : 100;

/**
 * Ends of the price slider for a view: its lowest and highest price, widened
 * to whole slider steps. Null when the view has no price range to choose from.
 * @param {{min?: number, max?: number}|null} [price] Price range reported by the facets API.
 * @returns {{min: number, max: number, step: number}|null}
 */
export function getPriceBounds(price) {
  const low = Number(price?.min);
  const high = Number(price?.max);
  if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return null;
  const step = priceStep(high - low);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  return max > min ? { min, max, step } : null;
}

/**
 * The price filter as sent to the API: a bound sitting on the end of the
 * slider is no filter at all.
 * @param {{min: number|null, max: number|null}} price Chosen range.
 * @param {{min: number, max: number}|null} bounds Slider ends.
 * @returns {{min: number|null, max: number|null}}
 */
export function normalizePriceRange(price, bounds) {
  if (!bounds) return { min: null, max: null };
  const clamp = (value) => Math.min(bounds.max, Math.max(bounds.min, value));
  const min = price?.min === null || price?.min === undefined ? null : clamp(Number(price.min));
  const max = price?.max === null || price?.max === undefined ? null : clamp(Number(price.max));
  return {
    min: min !== null && Number.isFinite(min) && min > bounds.min ? min : null,
    max: max !== null && Number.isFinite(max) && max < bounds.max ? max : null,
  };
}

/** Amount in the store's currency without decimals, e.g. "₹1,250". */
export const formatShopPrice = (value) => groupedMoney(Math.round(Number(value) || 0));

/** Build the backend request from the exact selected filters. */
export function buildShopQuery({
  view, term = "", selectedFacet = "", sort = "Featured", categoryViewNames = [],
  selectedCategories = [], selectedBrands = [], selectedConcerns = [],
  minPrice = null, maxPrice = null,
}) {
  const params = new URLSearchParams();
  params.set("view", view || "All Products");
  params.set("q", term.trim());
  params.set("facet", selectedFacet);
  params.set("sort", SORT_PARAMS[sort] || "featured");
  (categoryViewNames || []).forEach((value) => params.append("viewCategory", value));
  selectedCategories.forEach((value) => params.append("category", value));
  selectedBrands.forEach((value) => params.append("brand", value));
  selectedConcerns.forEach((value) => params.append("concern", value));
  if (minPrice !== null) params.set("minPrice", String(minPrice));
  if (maxPrice !== null) params.set("maxPrice", String(maxPrice));
  return params.toString();
}

const uniqueSorted = (names) => Array.from(new Set(names)).sort((a, b) => a.localeCompare(b));

/**
 * Distinct brand names, alphabetically.
 * @param {Array<string|{name?: string}>} brands
 * @returns {string[]}
 */
export const getBrandOptions = (brands) =>
  uniqueSorted(
    brands
      .map((b) => (typeof b === "string" ? b : b?.name || ""))
      .filter(Boolean),
  );

/**
 * Distinct product-form category names (type "form" or untyped), alphabetically.
 * @param {Array<string|object>} categories
 * @returns {string[]}
 */
export const getFormCategoryOptions = (categories) =>
  uniqueSorted(
    categories
      .filter((c) => c && (c.type === "form" || !c.type))
      .map((c) => (typeof c === "string" ? c : c.name))
      .filter(Boolean),
  );

/**
 * Distinct health-concern category names (type "concern"), alphabetically.
 * @param {Array<string|object>} categories
 * @returns {string[]}
 */
export const getConcernOptions = (categories) =>
  uniqueSorted(
    categories
      .filter((c) => c && c.type === "concern")
      .map((c) => (typeof c === "string" ? c : c.name))
      .filter(Boolean),
  );

/**
 * Product counts per category, concern and brand (keys lower-cased). A product
 * counts for a concern when its title, category or description mentions it or
 * its category is that concern.
 * @param {Array<object>} products
 * @param {string[]} concernOptions
 * @returns {{catMap: object, concernMap: object, brandMap: object}}
 */
export function countFilterMatches(products, concernOptions) {
  const catMap = {};
  const concernMap = {};
  const brandMap = {};

  products.forEach((product) => {
    // Category count
    const cat = (product.category || "").toLowerCase().trim();
    if (cat) catMap[cat] = (catMap[cat] || 0) + 1;

    // Brand count
    const br = (product.brand || "").toLowerCase().trim();
    if (br) brandMap[br] = (brandMap[br] || 0) + 1;

    // Concern count
    const pText = `${product.title || ""} ${product.category || ""} ${product.description || ""}`.toLowerCase();
    concernOptions.forEach((con) => {
      const cLower = con.toLowerCase().trim();
      if (pText.includes(cLower) || cat === cLower) {
        concernMap[cLower] = (concernMap[cLower] || 0) + 1;
      }
    });
  });

  return { catMap, concernMap, brandMap };
}

/**
 * Heading copy for a catalogue view.
 * @param {string} [view]
 * @returns {{eyebrow: string, title: string, copy: string}}
 */
export function getShopHeading(view) {
  const viewTitle = view || "All Products";
  return {
    eyebrow: "The Herbal Shelf",
    title: viewTitle,
    copy:
      view === "Brands"
        ? "Authentic herbal remedies from respected makers."
        : `Explore our collection of authentic ${viewTitle.toLowerCase()} remedies.`,
  };
}

/**
 * Resolve a parent category view to its own name and child category names.
 * Products store their category as a name, so this keeps parent views aligned
 * with the category hierarchy returned by the store API.
 * @param {string} [view]
 * @param {Array<object>} navigationCategories
 * @returns {string[]|null} Category names to include, or null for a regular view.
 */
export function getCategoryViewNames(view, navigationCategories = []) {
  const parent = navigationCategories.find(
    (category) => category.isParent && category.name?.toLowerCase() === view?.toLowerCase(),
  );
  if (!parent) return null;
  const parentId = String(parent._id);
  return [
    parent.name,
    ...navigationCategories
      .filter((category) => String(category.parentId || "") === parentId)
      .map((category) => category.name),
  ].filter(Boolean);
}

/**
 * Products matching the catalogue view, the selected facet, the checked
 * category/concern/brand filters and the search term.
 * @param {Array<object>} products
 * @param {object} filters
 * @param {string} [filters.view]
 * @param {string[]|null} [filters.categoryViewNames]
 * @param {string} filters.selectedFacet
 * @param {string[]} filters.selectedCategories
 * @param {string[]} filters.selectedConcerns
 * @param {string[]} filters.selectedBrands
 * @param {string} filters.term
 * @returns {Array<object>}
 */
export function filterShopProducts(
  products,
  { view, categoryViewNames, selectedFacet, selectedCategories, selectedConcerns, selectedBrands, term },
) {
  return products
    .filter((product) => {
      if (view === "Brands" && selectedFacet) {
        return (
          product.brand?.toLowerCase() === selectedFacet.toLowerCase()
        );
      }
      if (view === "Shop by Concern" && selectedFacet) {
        return `${product.title || ""} ${product.category || ""} ${product.description || ""}`
          .toLowerCase()
          .includes(selectedFacet.toLowerCase());
      }
      if (view && view !== "All Products" && view !== "Brands" && view !== "Shop by Concern") {
        const vLower = view.toLowerCase();
        if (categoryViewNames?.length) {
          const categoryNames = new Set(categoryViewNames.map((name) => name.toLowerCase()));
          return categoryNames.has(product.category?.toLowerCase() || "");
        }
        return (
          product.category?.toLowerCase() === vLower ||
          product.brand?.toLowerCase() === vLower
        );
      }
      return true;
    })
    .filter((product) => {
      if (selectedCategories.length === 0) return true;
      return selectedCategories.some(
        (cat) => product.category?.toLowerCase() === cat.toLowerCase()
      );
    })
    .filter((product) => {
      if (selectedConcerns.length === 0) return true;
      return selectedConcerns.some((con) =>
        `${product.title || ""} ${product.category || ""} ${product.description || ""}`
          .toLowerCase()
          .includes(con.toLowerCase())
      );
    })
    .filter((product) => {
      if (selectedBrands.length === 0) return true;
      return selectedBrands.some(
        (b) => product.brand?.toLowerCase() === b.toLowerCase()
      );
    })
    .filter((product) =>
      `${product.title || ""} ${product.brand || ""} ${product.category || ""} ${product.description || ""}`
        .toLowerCase()
        .includes(term.trim().toLowerCase())
    );
}

/**
 * A sorted copy of `products` for one of {@link SHOP_SORT_OPTIONS}
 * ("Featured": badged first, then by review count).
 * @param {Array<object>} products
 * @param {string} sort
 * @returns {Array<object>}
 */
export const sortShopProducts = (products, sort) => {
  const number = (value) => Number(value) || 0;
  return [...products].sort((a, b) => {
    if (sort === "Price: Low to high") return number(a.price) - number(b.price);
    if (sort === "Price: High to low") return number(b.price) - number(a.price);
    if (sort === "Top rated")
      return number(b.rating) - number(a.rating) || number(b.reviews) - number(a.reviews);
    if (sort === "Newest") return number(b.id) - number(a.id);
    return (
      Number(Boolean(b.badge)) - Number(Boolean(a.badge)) ||
      number(b.reviews) - number(a.reviews)
    );
  });
};

/**
 * `list` with `value` removed if present, otherwise appended.
 * @template T
 * @param {T[]} list
 * @param {T} value
 * @returns {T[]}
 */
export const toggleListValue = (list, value) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
