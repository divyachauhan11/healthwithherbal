const test = require("node:test");
const assert = require("node:assert/strict");

// Each test file runs in its own process, so the store is fixed here.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
process.env.STORE_CURRENCY = "USD";
process.env.INR_PER_USD = "80";
process.env.INTERNATIONAL_SHIPPING_USD = "";
const market = require("../src/services/storeMarket");

test("a product's USD prices are used when it has them", () => {
  assert.deepEqual(market.storePrices({ price: 499, original: 599, priceUsd: 7.5, originalUsd: 9 }), {
    price: 7.5,
    original: 9,
    currency: "USD",
  });
});

test("a product without USD prices is converted from rupees", () => {
  assert.deepEqual(market.storePrices({ price: 400, original: 480, priceUsd: null }), {
    price: 5,
    original: 6,
    currency: "USD",
  });
});

test("the list price never drops below the selling price", () => {
  // Only a USD selling price: no saving is shown rather than a converted,
  // unrelated list price.
  assert.deepEqual(market.storePrices({ price: 400, original: 480, priceUsd: 7 }), {
    price: 7,
    original: 7,
    currency: "USD",
  });
  assert.equal(market.storePrices({ price: 400, original: 480, priceUsd: 7, originalUsd: 5 }).original, 7);
});

test("rupee coupon amounts are converted; percentages are not", () => {
  assert.deepEqual(
    market.toStoreCoupon({ code: "A", discountType: "fixed", discountValue: 160, minOrderAmount: 800 }),
    { code: "A", discountType: "fixed", discountValue: 2, minOrderAmount: 10 },
  );
  assert.deepEqual(
    market.toStoreCoupon({ code: "B", discountType: "percent", discountValue: 10, maxDiscountAmount: 400 }),
    { code: "B", discountType: "percent", discountValue: 10, maxDiscountAmount: 5 },
  );
});

test("the international store delivers outside India only", () => {
  assert.deepEqual(market.resolveShipping("united kingdom"), {
    country: "United Kingdom",
    method: "international_express",
    fee: 5.63, // 450 rupees at 80 per dollar
  });
  assert.throws(() => market.resolveShipping("India"), /outside India/);
  assert.throws(() => market.resolveShipping("Canada", "standard"), /matches the shipping destination/);
  assert.equal(market.DESTINATION_COUNTRIES.includes("India"), false);
});

test("phone numbers keep their country code", () => {
  assert.equal(market.normalizeStorePhone("+44 7911 123456"), "447911123456");
  assert.equal(market.isValidStorePhone("447911123456"), true);
  assert.equal(market.isValidStorePhone("12345"), false);
  assert.deepEqual(market.STORE_ORDERS_FILTER, { currency: "USD" });
});
