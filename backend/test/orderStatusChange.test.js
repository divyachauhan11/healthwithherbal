const test = require("node:test");
const assert = require("node:assert/strict");
const { ORDER_STATUSES } = require("../src/constants/statuses");
const { planOrderStatusChange } = require("../src/utils/orderStatusChange");

test("returned and refunded are appended, keeping the existing positions", () => {
  assert.deepEqual(ORDER_STATUSES, [
    "placed", "processing", "shipped", "delivered", "cancelled", "returned", "refunded",
  ]);
});

test("refunding a paid order marks its payment refunded", () => {
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "delivered", newStatus: "refunded", paymentStatus: "paid" }),
    { paymentStatus: "refunded", stock: null },
  );
});

test("a refund before dispatch also returns the units to stock", () => {
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "processing", newStatus: "refunded", paymentStatus: "paid" }),
    { paymentStatus: "refunded", stock: "restore" },
  );
});

test("a return restocks once and leaves the payment paid until it is refunded", () => {
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "delivered", newStatus: "returned", paymentStatus: "paid" }),
    { paymentStatus: null, stock: "restore" },
  );
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "returned", newStatus: "refunded", paymentStatus: "paid", stockRestored: true }),
    { paymentStatus: "refunded", stock: null },
  );
});

test("undoing a refund marks the payment paid again and re-deducts restored stock", () => {
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "refunded", newStatus: "delivered", paymentStatus: "refunded" }),
    { paymentStatus: "paid", stock: null },
  );
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "refunded", newStatus: "processing", paymentStatus: "refunded", stockRestored: true }),
    { paymentStatus: "paid", stock: "deduct" },
  );
});

test("a refunded order can be cancelled without touching the refund", () => {
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "refunded", newStatus: "cancelled", paymentStatus: "refunded", stockRestored: true }),
    { paymentStatus: null, stock: null },
  );
});

test("a paid order cannot be cancelled without recording the refund", () => {
  assert.match(
    planOrderStatusChange({ oldStatus: "placed", newStatus: "cancelled", paymentStatus: "paid" }).error,
    /refunded/,
  );
});

test("orders with a pending or failed payment stay locked", () => {
  assert.ok(planOrderStatusChange({ oldStatus: "placed", newStatus: "refunded", paymentStatus: "pending" }).error);
  assert.ok(planOrderStatusChange({ oldStatus: "placed", newStatus: "refunded", paymentStatus: "failed" }).error);
  assert.deepEqual(
    planOrderStatusChange({ oldStatus: "placed", newStatus: "cancelled", paymentStatus: "failed" }),
    { paymentStatus: null, stock: "restore" },
  );
});
