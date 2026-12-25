const test = require("node:test");
const assert = require("node:assert/strict");
const { productSearchFilter } = require("../src/utils/productSearch");
const { productQuery } = require("../src/utils/productQuery");

/** Evaluate the subset of MongoDB filters these helpers produce. */
const matches = (doc, filter) =>
  Object.entries(filter).every(([key, condition]) => {
    if (key === "$and") return condition.every((clause) => matches(doc, clause));
    if (key === "$or") return condition.some((clause) => matches(doc, clause));
    if (condition instanceof RegExp) return condition.test(String(doc[key] ?? ""));
    if (condition && typeof condition === "object") {
      return Object.entries(condition).every(([operator, value]) =>
        operator === "$gte" ? doc[key] >= value : operator === "$lte" ? doc[key] <= value : false);
    }
    return doc[key] === condition;
  });

const product = {
  active: true,
  title: "Ashwagandha Churna",
  brand: "Dabur",
  category: "Powders",
  sku: "DAB-ASH-100",
  description: "Supports restful sleep and stress relief.",
  price: 240,
};

test("finds a product from part of a word, in any case", () => {
  assert.ok(matches(product, productSearchFilter("ashwa")));
  assert.ok(matches(product, productSearchFilter("CHURNA")));
  assert.ok(matches(product, productSearchFilter("ash-100")));
});

test("every word must match, in any field", () => {
  assert.ok(matches(product, productSearchFilter("dabur ashwa")));
  assert.ok(!matches(product, productSearchFilter("dabur triphala")));
});

test("special characters are searched literally", () => {
  assert.ok(!matches(product, productSearchFilter(".*")));
  assert.equal(productSearchFilter("   "), null);
});

test("descriptions are searched only on request", () => {
  assert.ok(!matches(product, productQuery({ q: "sleep" })));
  assert.ok(matches(product, productQuery({ q: "sleep" }, { searchDescription: true })));
});

test("price bounds filter the catalogue", () => {
  assert.ok(matches(product, productQuery({ minPrice: "200", maxPrice: "300" })));
  assert.ok(!matches(product, productQuery({ minPrice: "250" })));
  assert.ok(!matches(product, productQuery({ maxPrice: "100" })));
  assert.ok(matches(product, productQuery({ minPrice: "abc", maxPrice: "" })));
});
