const test = require("node:test");
const assert = require("node:assert/strict");
const { planShipmentUpdate } = require("../src/utils/orderShipment");

test("courier name and tracking number are tidied and stored", () => {
  assert.deepEqual(
    planShipmentUpdate({ status: "processing", courierName: "  Blue   Dart ", trackingId: " 7584 9302 1164 " }),
    { courierName: "Blue Dart", trackingId: "7584 9302 1164" },
  );
});

test("a courier can be saved before its tracking number is known", () => {
  assert.deepEqual(
    planShipmentUpdate({ status: "shipped", courierName: "India Post", trackingId: "" }),
    { courierName: "India Post", trackingId: "" },
  );
});

test("a tracking number needs the courier it belongs to", () => {
  const plan = planShipmentUpdate({ status: "shipped", courierName: " ", trackingId: "EE123456789IN" });
  assert.equal(plan.field, "courierName");
  assert.match(plan.error, /courier name/i);
});

test("both values empty removes the shipment details, even on a cancelled order", () => {
  assert.deepEqual(planShipmentUpdate({ status: "cancelled", courierName: "", trackingId: "" }), { courierName: "", trackingId: "" });
  assert.deepEqual(planShipmentUpdate({ status: "delivered" }), { courierName: "", trackingId: "" });
});

test("a cancelled order cannot be given shipment details", () => {
  const plan = planShipmentUpdate({ status: "cancelled", courierName: "DTDC", trackingId: "D12345678" });
  assert.equal(plan.conflict, true);
  assert.match(plan.error, /cancelled/i);
});

test("returned and refunded orders keep editable shipment details", () => {
  for (const status of ["returned", "refunded", "delivered", "placed"]) {
    assert.deepEqual(
      planShipmentUpdate({ status, courierName: "Delhivery", trackingId: "1490812345678" }),
      { courierName: "Delhivery", trackingId: "1490812345678" },
    );
  }
});

test("markup and unusual characters are refused", () => {
  assert.equal(planShipmentUpdate({ courierName: "<b>DTDC</b>", trackingId: "D1" }).field, "courierName");
  assert.equal(planShipmentUpdate({ courierName: "DTDC", trackingId: "<script>" }).field, "trackingId");
  assert.equal(planShipmentUpdate({ courierName: "DTDC", trackingId: "-starts-with-dash" }).field, "trackingId");
});

test("names in other scripts and common punctuation are accepted", () => {
  assert.deepEqual(
    planShipmentUpdate({ courierName: "श्री मारुति कूरियर (Jaipur) & Co.", trackingId: "SMC/24-25#0091_A.1" }),
    { courierName: "श्री मारुति कूरियर (Jaipur) & Co.", trackingId: "SMC/24-25#0091_A.1" },
  );
});

test("over-long values are refused", () => {
  assert.equal(planShipmentUpdate({ courierName: "A".repeat(61), trackingId: "1" }).field, "courierName");
  assert.equal(planShipmentUpdate({ courierName: "DTDC", trackingId: "1".repeat(41) }).field, "trackingId");
});
