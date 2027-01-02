const test = require("node:test");
const assert = require("node:assert/strict");

// The service reads the API configuration when it is loaded.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
process.env.WEB_ORIGIN = "https://shop.example";

const payuService = require("../src/services/payuService");
const { duePaymentsFilter, lookupOutcome, nextCheckDelayMs } = require("../src/services/payuSettlement");

const MINUTE = 60 * 1000;
const payuConfig = { payuKey: "merchantKey", payuSalt: "merchantSalt", payuEnvironment: "test" };

/** Run `run` while PayU's `verify_payment` answers with `body`. */
async function withPayuAnswer(body, run, status = 200) {
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), body: String(options.body) });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  try {
    return await run(calls);
  } finally {
    global.fetch = realFetch;
  }
}

test("re-checks of a pending payment thin out, then settle at every six hours", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((made) => nextCheckDelayMs(made) / MINUTE),
    [3, 5, 10, 20, 40, 80, 160],
  );
  assert.equal(nextCheckDelayMs(7), 6 * 60 * MINUTE);
  assert.equal(nextCheckDelayMs(40), 6 * 60 * MINUTE);
  assert.equal(nextCheckDelayMs(undefined), 3 * MINUTE);
});

test("only a PayU success for the checkout amount settles a pending payment", () => {
  assert.equal(lookupOutcome({ status: "success", amt: "349.00" }, 349), "paid");
  assert.equal(lookupOutcome({ status: "SUCCESS", transaction_amount: "349.00" }, 349), "paid");
  assert.equal(lookupOutcome({ status: "success", amt: "1.00" }, 349), "mismatch");
  assert.equal(lookupOutcome({ status: "success" }, 349), "mismatch");
  assert.equal(lookupOutcome({ status: "pending", amt: "349.00" }, 349), "pending");
  // A failure is left to PayU's own return: the shopper may still be retrying.
  assert.equal(lookupOutcome({ status: "failure", amt: "349.00" }, 349), "pending");
  assert.equal(lookupOutcome(null, 349), "pending");
});

test("pending PayU payments between two minutes and seven days old are due a check", () => {
  const now = new Date("2027-01-02T10:00:00Z");
  const filter = duePaymentsFilter(now);
  assert.equal(filter.gateway, "payu");
  assert.equal(filter.status, "pending");
  assert.equal(filter.createdAt.$lte.toISOString(), "2027-01-02T09:58:00.000Z");
  assert.equal(filter.createdAt.$gte.toISOString(), "2026-12-26T10:00:00.000Z");
  assert.deepEqual(filter.$or, [{ nextCheckAt: null }, { nextCheckAt: { $lte: now } }]);
});

test("a PayU lookup returns the transaction PayU has", async () => {
  const txnid = "HWH-ABC123-0A1B2C";
  const details = { mihpayid: "403993715524045752", status: "success", amt: "349.00", mode: "UPI" };
  await withPayuAnswer({ status: 1, msg: "1 out of 1 Transactions Fetched Successfully", transaction_details: { [txnid]: details } }, async (calls) => {
    assert.deepEqual(await payuService.lookupTransaction(txnid, payuConfig), details);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /^https:\/\/test\.payu\.in\/merchant\/postservice/);
    assert.match(calls[0].body, /command=verify_payment/);
    assert.match(calls[0].body, new RegExp(`var1=${txnid}`));
  });
});

test("a PayU lookup reports a transaction PayU never saw as null, where verification throws", async () => {
  const txnid = "HWH-ABC123-0A1B2C";
  const answer = {
    status: 0,
    msg: "0 out of 1 Transactions Fetched Successfully",
    transaction_details: { [txnid]: { mihpayid: "Not Found", status: "Not Found" } },
  };
  await withPayuAnswer(answer, async () => {
    assert.equal(await payuService.lookupTransaction(txnid, payuConfig), null);
    await assert.rejects(payuService.verifyTransaction(txnid, payuConfig), /verification failed/);
  });
});

test("a PayU lookup fails when PayU does not answer properly", async () => {
  await withPayuAnswer("", () => assert.rejects(payuService.lookupTransaction("HWH-A-0A1B2C", payuConfig), /lookup failed/));
  await withPayuAnswer({ error: "down" }, () => assert.rejects(payuService.lookupTransaction("HWH-A-0A1B2C", payuConfig), /lookup failed/), 503);
});
