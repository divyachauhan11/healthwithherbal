const test = require("node:test");
const assert = require("node:assert/strict");

// Each test file runs in its own process, so the store is fixed here.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
delete process.env.STORE_MARKET;
delete process.env.CONTACT_EMAIL;
const config = require("../src/config");
const market = require("../src/services/storeMarket");
const StoreSetting = require("../src/models/StoreSetting");

test("the Indian store is the default and sells in rupees", () => {
  assert.equal(config.storeMarket, "india");
  assert.equal(market.IS_INTERNATIONAL, false);
  assert.equal(market.CURRENCY, "INR");
  assert.equal(config.contactEmail, "healthwithherbal.sales@gmail.com");
});

test("the Indian store has one delivery option at the flat charge", () => {
  assert.deepEqual(market.shippingOptions({ priorityFee: 12.99 }), [
    { method: "standard", name: "Standard Delivery", price: 100, estimatedDays: "3-5 business days", currency: "INR" },
  ]);
});

test("orders within India are charged the flat delivery charge", () => {
  assert.deepEqual(market.resolveOrderShipping({ country: "India" }), { method: "standard", fee: 100 });
  assert.deepEqual(market.resolveOrderShipping({ country: "india", requestedMethod: "standard" }), {
    method: "standard",
    fee: 100,
  });
  // Priority shipping exists only in the international store.
  assert.deepEqual(market.resolveOrderShipping({ country: "India", requestedMethod: "priority" }), {
    method: "standard",
    fee: 100,
  });
});

test("the delivery charge set in the admin portal is charged on orders within India", () => {
  assert.deepEqual(market.shippingOptions({ deliveryCharge: 80 }), [
    { method: "standard", name: "Standard Delivery", price: 80, estimatedDays: "3-5 business days", currency: "INR" },
  ]);
  assert.deepEqual(market.resolveOrderShipping({ country: "India", deliveryCharge: 80 }), {
    method: "standard",
    fee: 80,
  });
  assert.deepEqual(market.resolveOrderShipping({ country: "India", deliveryCharge: 0 }), {
    method: "standard",
    fee: 0,
  });
});

test("the delivery charge is validated", () => {
  assert.equal(market.parseDeliveryCharge("120"), 120);
  assert.equal(market.parseDeliveryCharge(0), 0);
  assert.equal(market.parseDeliveryCharge("49.999"), 50);
  for (const bad of ["", " ", null, undefined, "abc", -1, 5001, Infinity, true, [80]]) {
    assert.equal(market.parseDeliveryCharge(bad), null);
  }
});

test("the saved delivery charge is used, otherwise the default", async (t) => {
  const stored = { value: undefined };
  t.mock.method(StoreSetting, "findOne", () => ({ lean: async () => (stored.value === undefined ? null : stored) }));
  assert.equal(await market.getDeliveryCharge(), 100);
  assert.deepEqual(await market.getShippingCharges(), { deliveryCharge: 100 });
  stored.value = 60;
  assert.deepEqual(await market.getShippingCharges(), { deliveryCharge: 60 });
  stored.value = 0;
  assert.equal(await market.getDeliveryCharge(), 0);
  stored.value = "not a number";
  assert.equal(await market.getDeliveryCharge(), 100);
});

test("Indian phone numbers are kept as ten digits", () => {
  assert.equal(market.normalizePhone("+91 98765 43210"), "9876543210");
  assert.equal(market.isValidPhone("9876543210"), true);
  assert.equal(market.isValidPhone("447911123456"), false);
  assert.equal(market.phoneWithPrefix("9876543210"), "+919876543210");
  assert.equal(market.validatePhoneInput("+91 9876543210"), "");
  assert.match(market.validatePhoneInput("12345"), /10-digit Indian mobile number/);
});

test("Indian addresses need a state and a six-digit PIN code", () => {
  assert.equal(market.validateRegionInput({ state: "Rajasthan", postalCode: "302001", country: "India" }), "");
  assert.match(market.validateRegionInput({ state: "", postalCode: "302001", country: "India" }), /state/);
  assert.match(market.validateRegionInput({ state: "Rajasthan", postalCode: "3020", country: "India" }), /PIN code/);
  assert.match(
    market.validateRegionInput({ state: "Texas", postalCode: "73301", country: "United States" }),
    /within India only/,
  );
});
