const test = require("node:test");
const assert = require("node:assert/strict");

// The config module validates the environment when it is first loaded.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
process.env.ADMIN_SESSION_SECRET = "unit-test-secret-unit-test-secret-0123456789";
const { createOrderReceipt, isValidOrderReceipt } = require("../src/utils/orderReceipt");

test("a receipt opens the order it was issued for", () => {
  const receipt = createOrderReceipt("HWH-AAA-111111");
  assert.equal(isValidOrderReceipt("HWH-AAA-111111", receipt), true);
});

test("a receipt does not open another order", () => {
  const receipt = createOrderReceipt("HWH-AAA-111111");
  assert.equal(isValidOrderReceipt("HWH-BBB-222222", receipt), false);
});

test("tampered, expired and malformed receipts are refused", (t) => {
  const receipt = createOrderReceipt("HWH-AAA-111111");
  const [expiresAt, signature] = receipt.split(".");
  assert.equal(isValidOrderReceipt("HWH-AAA-111111", `${Number(expiresAt) + 1000}.${signature}`), false);
  assert.equal(isValidOrderReceipt("HWH-AAA-111111", `${expiresAt}.${signature.slice(0, -2)}xx`), false);
  for (const junk of ["", "abc", ".", "123.", undefined, null, ["a"], { $gt: "" }]) {
    assert.equal(isValidOrderReceipt("HWH-AAA-111111", junk), false);
  }
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 25 * 60 * 60 * 1000 });
  assert.equal(isValidOrderReceipt("HWH-AAA-111111", receipt), false, "expired after 24 hours");
});
