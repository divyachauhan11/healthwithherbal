const { toStorefrontProduct } = require("../services/storeMarket");
const escapeRegex = require("./escapeRegex");
const exact = (value) => new RegExp(`^${escapeRegex(String(value).trim().slice(0, 100))}$`, "i");
const list = (value) => (Array.isArray(value) ? value : value ? [value] : []).slice(0, 40).map(String).filter(Boolean);
const textMatch = (value) => {
  const regex = new RegExp(escapeRegex(String(value).slice(0, 100)), "i");
  return { $or: [{ title: regex }, { category: regex }, { description: regex }] };
};
function productQuery(query = {}) {
  const clauses = [{ active: true }];
  if (String(query.q || "").trim()) clauses.push({ $text: { $search: String(query.q).trim().slice(0, 100) } });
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
// Storefront shape of a product, priced in this store's currency.
const serializeProduct = toStorefrontProduct;
module.exports = { productQuery, sorts, serializeProduct };
