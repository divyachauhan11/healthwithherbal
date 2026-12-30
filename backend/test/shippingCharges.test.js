const test = require("node:test");
const assert = require("node:assert/strict");

process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
const StoreSetting = require("../src/models/StoreSetting");
const shippingCharges = require("../src/services/shippingCharges");

test("the store has one delivery option at the flat charge", () => {
  assert.deepEqual(shippingCharges.shippingOptions(), [
    { method: "standard", name: "Standard Delivery", price: 100, estimatedDays: "3-5 business days", currency: "INR" },
  ]);
});

test("the delivery option carries the charge set in the admin portal", () => {
  assert.equal(shippingCharges.shippingOptions({ deliveryCharge: 80 })[0].price, 80);
  assert.equal(shippingCharges.shippingOptions({ deliveryCharge: 0 })[0].price, 0);
  assert.equal(shippingCharges.shippingOptions({ deliveryCharge: 49.999 })[0].price, 50);
});

test("the delivery charge is validated", () => {
  assert.equal(shippingCharges.parseDeliveryCharge("120"), 120);
  assert.equal(shippingCharges.parseDeliveryCharge(0), 0);
  assert.equal(shippingCharges.parseDeliveryCharge("49.999"), 50);
  assert.equal(shippingCharges.parseDeliveryCharge(5000), 5000);
  for (const bad of ["", " ", null, undefined, "abc", -1, 5001, Infinity, true, [80]]) {
    assert.equal(shippingCharges.parseDeliveryCharge(bad), null);
  }
});

test("the saved delivery charge is used, otherwise the default", async (t) => {
  const stored = { value: undefined };
  t.mock.method(StoreSetting, "findOne", () => ({ lean: async () => (stored.value === undefined ? null : stored) }));
  assert.equal(await shippingCharges.getDeliveryCharge(), 100);
  stored.value = 60;
  assert.equal(await shippingCharges.getDeliveryCharge(), 60);
  stored.value = 0;
  assert.equal(await shippingCharges.getDeliveryCharge(), 0);
  stored.value = "not a number";
  assert.equal(await shippingCharges.getDeliveryCharge(), 100);
});
