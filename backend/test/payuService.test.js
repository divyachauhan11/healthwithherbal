const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const payuService = require("../src/services/payuService");

const config = {
  payuKey: "merchantKey",
  payuSalt: "merchantSalt",
  payuEnvironment: "test",
  payuCallbackUrl: "https://shop.example/api/orders/payu/callback",
  publicWebOrigin: "https://shop.example",
};
const sha512 = (value) => crypto.createHash("sha512").update(value).digest("hex");
const order = {
  orderNumber: "HWH-ABC123-0A1B2C",
  total: 499,
  customer: { firstName: "Asha", email: "asha@example.com", phone: "9876543210" },
};

/** PayU's reverse hash for a response to `fields` with the given status. */
function responseHash(fields, status, additionalCharges) {
  const reverse = [config.payuSalt, status, "", "", "", "", "", "", "", "", "", "", fields.email, fields.firstname, fields.productinfo, fields.amount, fields.txnid, fields.key].join("|");
  return sha512(additionalCharges ? `${additionalCharges}|${reverse}` : reverse);
}

test("payment request is signed with PayU's request hash", () => {
  const { action, fields } = payuService.buildPaymentRequest({ config, order, callbackUrl: config.payuCallbackUrl });
  assert.equal(action, "https://test.payu.in/_payment");
  assert.equal(fields.amount, "499.00");
  assert.equal(fields.surl, config.payuCallbackUrl);
  assert.equal(
    fields.hash,
    sha512(`merchantKey|${order.orderNumber}|499.00|${fields.productinfo}|Asha|asha@example.com|||||||||||merchantSalt`),
  );
});

test("response hash is verified, including additional charges", () => {
  const { fields } = payuService.buildPaymentRequest({ config, order, callbackUrl: config.payuCallbackUrl });
  const response = { ...fields, status: "success" };
  assert.equal(payuService.verifyResponseHash({ ...response, hash: responseHash(fields, "success") }, config), true);
  assert.equal(
    payuService.verifyResponseHash(
      { ...response, additional_charges: "10.00", hash: responseHash(fields, "success", "10.00") },
      config,
    ),
    true,
  );
});

test("a response with a changed status, amount or hash is rejected", () => {
  const { fields } = payuService.buildPaymentRequest({ config, order, callbackUrl: config.payuCallbackUrl });
  const failureHash = responseHash(fields, "failure");
  assert.equal(payuService.verifyResponseHash({ ...fields, status: "success", hash: failureHash }, config), false);
  assert.equal(
    payuService.verifyResponseHash({ ...fields, amount: "1.00", status: "success", hash: responseHash(fields, "success") }, config),
    false,
  );
  assert.equal(payuService.verifyResponseHash({ ...fields, status: "success", hash: "not-hex" }, config), false);
  assert.equal(payuService.verifyResponseHash({ ...fields, status: "success" }, config), false);
});

test("PayU counts as configured only with key, salt and an https callback", () => {
  assert.equal(payuService.isPayuConfigured(config), true);
  assert.equal(payuService.isPayuConfigured({ ...config, payuSalt: "" }), false);
  assert.equal(
    payuService.isPayuConfigured({ ...config, payuCallbackUrl: "", publicWebOrigin: "http://localhost:3000" }),
    false,
  );
});
