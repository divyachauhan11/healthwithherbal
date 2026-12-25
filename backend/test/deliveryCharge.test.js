const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DOMESTIC_DELIVERY_CHARGE,
  deliveryChargeFor,
  resolveShippingMethod,
  calculateCouponAdjustment,
  calculateOrderTotal,
} = require("../src/services/pricingService");

test("every order within India carries the flat delivery charge", () => {
  assert.equal(DOMESTIC_DELIVERY_CHARGE, 100);
  assert.equal(deliveryChargeFor({ isDomestic: true }), 100);
  assert.equal(deliveryChargeFor(), 100);
});

test("the delivery charge does not depend on the order value", () => {
  for (const subtotal of [1, 99, 999, 25000]) {
    const shipping = deliveryChargeFor({ isDomestic: true });
    assert.equal(calculateOrderTotal({ subtotal, discount: 0, shipping }), subtotal + 100);
  }
});

test("orders within India always use the standard method", () => {
  assert.equal(resolveShippingMethod({ isDomestic: true }), "standard");
  assert.equal(resolveShippingMethod({ requestedMethod: "standard", isDomestic: true }), "standard");
});

test("the retired express method is treated as standard, not refused", () => {
  assert.equal(resolveShippingMethod({ requestedMethod: "express", isDomestic: true }), "standard");
});

test("a method that does not match the destination is refused", () => {
  assert.equal(resolveShippingMethod({ requestedMethod: "international_express", isDomestic: true }), null);
  assert.equal(resolveShippingMethod({ requestedMethod: "standard", isDomestic: false }), null);
  assert.equal(resolveShippingMethod({ requestedMethod: "express", isDomestic: false }), null);
  assert.equal(resolveShippingMethod({ isDomestic: false }), "international_express");
});

test("percentage and fixed coupons leave the delivery charge in place", () => {
  const percent = calculateCouponAdjustment({
    subtotal: 1000, shipping: 100, discountType: "percent", discountValue: 10,
  });
  assert.deepEqual(percent, { discount: 100, shipping: 100 });
  const fixed = calculateCouponAdjustment({
    subtotal: 1000, shipping: 100, discountType: "fixed", discountValue: 250,
  });
  assert.deepEqual(fixed, { discount: 250, shipping: 100 });
  assert.equal(calculateOrderTotal({ subtotal: 1000, ...fixed }), 850);
});

test("only a free-shipping coupon waives the delivery charge", () => {
  const adjusted = calculateCouponAdjustment({
    subtotal: 500, shipping: 100, discountType: "free_shipping", discountValue: 0,
  });
  assert.deepEqual(adjusted, { discount: 0, shipping: 0 });
});
