const escapeRegex = require("./escapeRegex");
const { productSearchFilter, searchTerms, NAME_FIELDS, NAME_AND_DESCRIPTION_FIELDS } = require("./productSearch");
const exact = (value) => new RegExp(`^${escapeRegex(String(value).trim().slice(0, 100))}$`, "i");
const list = (value) => (Array.isArray(value) ? value : value ? [value] : []).slice(0, 40).map(String).filter(Boolean);
const textMatch = (value) => {
  const regex = new RegExp(escapeRegex(String(value).slice(0, 100)), "i");
  return { $or: [{ title: regex }, { category: regex }, { description: regex }] };
};
/** A price bound from the query string, or null when absent / not a number. */
const priceBound = (value) => {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};
/**
 * Storefront product filter for a request's query string.
 * @param {object} [query] `q`, `category`, `brand`, `concern`, `view`,
 *   `viewCategory`, `facet`, `minPrice`, `maxPrice`.
 * @param {{searchDescription?: boolean}} [options] Also look for the search
 *   words in product descriptions (used when names alone find nothing).
 */
function productQuery(query = {}, { searchDescription = false } = {}) {
  const clauses = [{ active: true }];
  const search = productSearchFilter(query.q, searchDescription ? NAME_AND_DESCRIPTION_FIELDS : NAME_FIELDS);
  if (search) clauses.push(search);
  const minPrice = priceBound(query.minPrice);
  const maxPrice = priceBound(query.maxPrice);
  if (minPrice !== null || maxPrice !== null) {
    clauses.push({
      price: {
        ...(minPrice !== null ? { $gte: minPrice } : {}),
        ...(maxPrice !== null ? { $lte: maxPrice } : {}),
      },
    });
  }
  const categories = list(query.category);
  const brands = list(query.brand);
  if (categories.length) clauses.push({ category: { $in: categories.map(exact) } });
  if (brands.length) clauses.push({ brand: { $in: brands.map(exact) } });
  const view = String(query.view || "").slice(0, 100);
  if (view && !["All Products", "Brands", "Shop by Concern"].includes(view)) {
    const viewCategories = list(query.viewCategory);
    clauses.push(viewCategories.length
      ? { category: { $in: viewCategories.map(exact) } }
      : { $or: [{ category: exact(view) }, { brand: exact(view) }] });
  }
  if (query.facet && view === "Brands") clauses.push({ brand: exact(query.facet) });
  if (query.facet && view === "Shop by Concern") clauses.push(textMatch(query.facet));
  const concerns = list(query.concern);
  if (concerns.length) clauses.push({ $or: concerns.map(textMatch) });
  return { $and: clauses };
}
const sorts = {
  featured: { reviews: -1, legacyId: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  rating: { rating: -1, reviews: -1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
};
const serializeProduct = ({ legacyId, ...product }) => ({
  ...product, id: legacyId || product._id,
  rating: Number(product.rating) || 0, reviews: Number(product.reviews) || 0,
});
/**
 * Filter for a storefront product request. Search words are matched against
 * product names, brands, categories and SKUs; when that finds nothing they are
 * also looked for in descriptions, so a search such as a health concern still
 * leads somewhere.
 * @param {import("mongoose").Model} Product
 * @param {object} query Request query string.
 * @returns {Promise<object>}
 */
async function resolveProductQuery(Product, query = {}) {
  const filter = productQuery(query);
  if (!searchTerms(query.q).length || (await Product.exists(filter))) return filter;
  return productQuery(query, { searchDescription: true });
}
/**
 * `select()` for product lists: the long text fields are only needed on the
 * product page, which loads the full record.
 */
const PRODUCT_SUMMARY_SELECT = "-description -benefits -ingredientsDirections";

module.exports = { productQuery, resolveProductQuery, sorts, serializeProduct, PRODUCT_SUMMARY_SELECT };
