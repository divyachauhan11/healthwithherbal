const test = require("node:test");
const assert = require("node:assert/strict");
const { isStockTracked } = require("../src/services/inventoryService");
const lowStockProductFilter = require("../src/utils/lowStockFilter");
const { productSchema } = require("../src/routes/adminSchemas");

const product = {
  title: "Triphala Churna", sku: "SKU-1", brand: "Dhanwantari", category: "Digestive Care",
  description: "A traditional blend.", original: 299, price: 249,
};

test("products are tracked unless tracking was switched off", () => {
  assert.equal(isStockTracked({ stockQty: 4 }), true); // saved before the field existed
  assert.equal(isStockTracked({ trackStock: true, stockQty: 0 }), true);
  assert.equal(isStockTracked({ trackStock: false, stockQty: 0 }), false);
  assert.equal(isStockTracked(null), true);
});

test("untracked products are left out of the low-stock list", () => {
  assert.deepEqual(lowStockProductFilter().trackStock, { $ne: false });
});

test("a tracked product needs a stock quantity", () => {
  const parsed = productSchema.safeParse(product);
  assert.equal(parsed.success, false);
  assert.match(parsed.error.flatten().fieldErrors.stockQty[0], /stock quantity/i);
  assert.equal(productSchema.safeParse({ ...product, stockQty: 12 }).data.trackStock, true);
});

test("an untracked product can be saved without a stock quantity", () => {
  const parsed = productSchema.safeParse({ ...product, trackStock: false });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.trackStock, false);
  assert.equal(parsed.data.stockQty, undefined);
});

test("the switch must be a real true/false value", () => {
  assert.equal(productSchema.safeParse({ ...product, stockQty: 3, trackStock: "false" }).success, false);
  assert.equal(productSchema.safeParse({ ...product, trackStock: false, stockQty: -1 }).success, false);
});
