const test = require("node:test");
const assert = require("node:assert/strict");

// Each test file runs in its own process, so the store is fixed here.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
delete process.env.STORE_CURRENCY;
const market = require("../src/services/storeMarket");

test("the Indian store charges rupee prices as stored", () => {
  const product = { price: 499, original: 599, priceUsd: 7, originalUsd: 9, legacyId: 12, _id: "a" };
  assert.deepEqual(market.storePrices(product), { price: 499, original: 599, currency: "INR" });
  const shown = market.toStorefrontProduct(product);
  assert.equal(shown.id, 12);
  assert.equal("priceUsd" in shown || "originalUsd" in shown || "legacyId" in shown, false);
});

test("the Indian store delivers in India and abroad", () => {
  assert.deepEqual(market.resolveShipping("India"), { country: "India", method: "standard", fee: 0 });
  assert.deepEqual(market.resolveShipping("india", "express"), { country: "India", method: "express", fee: 99 });
  assert.deepEqual(market.resolveShipping("Canada"), { country: "Canada", method: "international_express", fee: 450 });
  assert.throws(() => market.resolveShipping("India", "international_express"), /matches the shipping destination/);
  assert.throws(() => market.resolveShipping("Canada", "standard"), /matches the shipping destination/);
  assert.throws(() => market.resolveShipping("Atlantis"), /do not deliver/);
});

test("coupons and phone numbers keep their Indian form", () => {
  const coupon = { discountType: "fixed", discountValue: 150, minOrderAmount: 500 };
  assert.equal(market.toStoreCoupon(coupon), coupon);
  assert.equal(market.normalizeStorePhone("+91 98765 43210"), "9876543210");
  assert.equal(market.isValidStorePhone("9876543210"), true);
  assert.equal(market.isValidStorePhone("447911123456"), false);
  assert.deepEqual(market.STORE_ORDERS_FILTER, { currency: { $ne: "USD" } });
});
