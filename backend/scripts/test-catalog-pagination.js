// Integration checks against the configured database. Does not modify records.
// Product indexes must be installed by normal server startup before this runs.
require("dotenv").config();
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const root = require("node:path").join(__dirname, "../src");
async function run() {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, serverSelectionTimeoutMS: 10000 });
  const models = {};
  for (const name of ["Product", "Category", "ProductCategory", "InventoryLog", "Order", "Payment", "ReturnExchangeRequest", "BlogComment", "ProductReview", "User"]) models[name] = require(`${root}/models/${name}`);
  const call = async (handler, req = {}) => {
    let result;
    let status = 200;
    await handler({ query: {}, params: {}, ...req }, {
      status(code) { status = code; return this; },
      json(data) { result = data; },
    }, (error) => { throw error; });
    assert.equal(status, 200, JSON.stringify(result));
    return result;
  };
  const route = (router, path) => router.stack.find((layer) => layer.route?.path === path).route.stack.at(-1).handle;
  const products = require(`${root}/routes/productRoutes`);
  const page1 = await call(route(products, "/"), { query: { page: 1, limit: 24 } });
  const page2 = await call(route(products, "/"), { query: { page: 2, limit: 24 } });
  assert(page1.total > 0, "Seed products before running integration checks");
  assert(page1.items.length <= 24);
  assert(page2.items.every((p) => !page1.items.some((first) => first._id.toString() === p._id.toString())));
  assert(page1.items.every((p) => !("description" in p)));
  const capped = await call(route(products, "/"), { query: { limit: 100000 } });
  assert.equal(capped.limit, 48);
  assert(capped.items.length <= 48);
  const empty = await call(route(products, "/"), { query: { page: 1000000 } });
  assert.equal(empty.items.length, 0);
  const sample = page1.items[0];
  const filtered = await call(route(products, "/"), { query: { category: sample.category, brand: sample.brand, sort: "price_asc" } });
  assert(filtered.items.every((p) => p.category.toLowerCase() === sample.category.toLowerCase() && p.brand.toLowerCase() === sample.brand.toLowerCase()));
  assert(filtered.items.every((p, i, rows) => i === 0 || rows[i - 1].price <= p.price));
  const search = await call(route(products, "/"), { query: { q: "amla" } });
  assert(search.total > 0);
  // Exercise the actual frontend menu-to-backend query contract.
  const { getInitialShopFilters, buildShopQuery } = await import("../../frontend/src/components/pages/shop/shop-utils.js");
  for (const selection of [
    { view: sample.category, category: sample.category },
    { view: "Brands", initialTerm: sample.brand, brand: sample.brand },
  ]) {
    const params = new URLSearchParams(buildShopQuery({ view: selection.view, ...getInitialShopFilters(selection.view, selection.initialTerm) }));
    const page = await call(route(products, "/"), { query: Object.fromEntries(params) });
    const field = selection.category ? "category" : "brand";
    const expected = selection[field];
    assert(page.items.length > 0);
    assert(page.items.every((item) => item[field]?.toLowerCase() === expected.toLowerCase()));
    const count = await models.Product.countDocuments({ active: true, [field]: expected });
    assert.equal(page.total, count);
    console.log(`Menu ${field} filter: ${page.total} correct matches for ${expected}.`);
  }
  const detail = await call(route(products, "/:id"), { params: { id: sample.slug || String(sample.id) } });
  assert.equal(String(detail._id), String(sample._id));
  assert.equal(typeof detail.description, "string");
  const lookup = await call(route(products, "/lookup"), { query: { ids: `${sample.id},${sample._id}` } });
  assert.equal(lookup.items.length, 1);
  assert.equal(lookup.items[0].id, sample.id);
  const init = await call(route(require(`${root}/routes/storeRoutes`), "/init"));
  assert(init.products.length <= 14);
  assert(init.homeProducts.latest.length <= 6);
  assert(init.homeProducts.topRated.length <= 4);
  assert(init.products.every((p) => !("description" in p)));
  console.log(`Shop: ${page1.items.length} of ${page1.total} products per page; filters, search, sorting, slug and saved-ID lookup passed.`);
  console.log(`Homepage: ${init.products.length} products, ${JSON.stringify(init).length} bytes.`);

  const handlers = {};
  const router = { get: (path, ...f) => { handlers[path] = f.at(-1); }, post() {}, put() {}, patch() {}, delete() {} };
  const deps = { router, asyncHandler: (f) => f, validId: mongoose.isValidObjectId, ...models };
  require(`${root}/routes/adminProductRoutes`)(deps);
  require(`${root}/routes/adminDashboardRoutes`)(deps);
  const admin1 = await call(handlers["/products"]);
  const admin2 = await call(handlers["/products"], { query: { page: 2, sort: "price", direction: "asc" } });
  assert(admin1.items.length <= 25 && admin2.items.length <= 25);
  assert(admin1.items.every((p) => !("description" in p)));
  assert(admin2.items.every((p, i, rows) => i === 0 || rows[i - 1].price <= p.price));
  const parent = await models.Category.findOne({ isParent: true }).lean();
  if (parent) {
    const scoped = await call(handlers["/products"], { query: { parentCategoryId: String(parent._id), limit: 10 } });
    assert(scoped.items.length <= 10);
    assert(scoped.total >= scoped.items.length);
  }
  const stocks = await call(handlers["/low-stock"], { query: { stock: "critical" } });
  assert(stocks.items.length <= 25);
  assert(stocks.items.every((p) => p.stockQty > 0 && p.stockQty <= 4));
  assert(stocks.stockCounts.total >= stocks.total);
  const adminDetail = await call(handlers["/products/:id"], { params: { id: String(sample._id) } });
  assert.equal(adminDetail.item.description, detail.description);
  const dashboard = await call(handlers["/dashboard"]);
  assert.equal(dashboard.stats.productCount, await models.Product.countDocuments());
  assert(dashboard.lowStockProducts.length <= 7);
  assert.equal(dashboard.stats.inventory.totalSkus, dashboard.stats.productCount);
  console.log(`Admin: ${admin1.items.length} of ${admin1.total} rows; scoped lists, stock bands, full editing record and global dashboard totals passed.`);
}
run().catch((error) => { console.error(error.name, error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
