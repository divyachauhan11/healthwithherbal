const test = require("node:test");
const assert = require("node:assert/strict");

// Each test file runs in its own process, so the store is fixed here.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
process.env.STORE_MARKET = "international";
delete process.env.CONTACT_EMAIL;
delete process.env.CLOUDINARY_FOLDER;
const config = require("../src/config");
const market = require("../src/services/storeMarket");
const StoreSetting = require("../src/models/StoreSetting");
const payuService = require("../src/services/payuService");

test("the international store sells in US dollars with its own contact inbox", () => {
  assert.equal(config.storeMarket, "international");
  assert.equal(market.IS_INTERNATIONAL, true);
  assert.equal(market.CURRENCY, "USD");
  assert.equal(config.contactEmail, "healthwithherbalindia@gmail.com");
  assert.equal(config.cloudinaryFolder, "healthwithherbal-international");
});

test("shoppers choose between free standard and paid priority shipping", () => {
  assert.deepEqual(market.shippingOptions(), [
    { method: "standard", name: "Standard Shipping", price: 0, estimatedDays: "10-25 business days", currency: "USD" },
    { method: "priority", name: "Priority Shipping", price: 12.99, estimatedDays: "3-7 business days", currency: "USD" },
  ]);
  assert.equal(market.shippingOptions({ priorityFee: 15.5 })[1].price, 15.5);
});

test("an order is charged the fee of the shipping option it chose", () => {
  assert.deepEqual(market.resolveOrderShipping({ country: "United States" }), { method: "standard", fee: 0 });
  assert.deepEqual(
    market.resolveOrderShipping({ country: "United Kingdom", requestedMethod: "priority", priorityFee: 12.99 }),
    { method: "priority", fee: 12.99 },
  );
  // The fee an admin saved is the one charged.
  assert.deepEqual(
    market.resolveOrderShipping({ country: "Canada", requestedMethod: "priority", priorityFee: 9.5 }),
    { method: "priority", fee: 9.5 },
  );
});

test("orders to India or with an unknown shipping option are refused", () => {
  assert.match(market.resolveOrderShipping({ country: "India" }).error, /outside India/);
  assert.match(market.resolveOrderShipping({ country: "" }).error, /country/);
  assert.match(
    market.resolveOrderShipping({ country: "United States", requestedMethod: "international_express" }).error,
    /Standard Shipping or Priority Shipping/,
  );
});

test("the priority shipping fee entered by an admin is checked", () => {
  assert.equal(market.parsePriorityShippingFee("12.99"), 12.99);
  assert.equal(market.parsePriorityShippingFee(0), 0);
  assert.equal(market.parsePriorityShippingFee("14.999"), 15);
  for (const bad of ["", null, undefined, "abc", -1, 501, Infinity]) {
    assert.equal(market.parsePriorityShippingFee(bad), null);
  }
});

test("the saved priority shipping fee is used, otherwise the default", async (t) => {
  const stored = { value: undefined };
  t.mock.method(StoreSetting, "findOne", () => ({ lean: async () => (stored.value === undefined ? null : stored) }));
  assert.equal(await market.getPriorityShippingFee(), 12.99);
  stored.value = 18;
  assert.equal(await market.getPriorityShippingFee(), 18);
  stored.value = "not a number";
  assert.equal(await market.getPriorityShippingFee(), 12.99);
});

test("phone numbers keep their country code and are required", () => {
  assert.equal(market.normalizePhone("+1 (415) 555-0132"), "14155550132");
  assert.equal(market.isValidPhone("14155550132"), true);
  assert.equal(market.isValidPhone("12345"), false);
  assert.equal(market.phoneWithPrefix("447911123456"), "+447911123456");
  assert.equal(market.validatePhoneInput("+44 7911 123456"), "");
  assert.match(market.validatePhoneInput(""), /required to ship/);
});

test("addresses abroad take any country but India, an optional state and a postal code", () => {
  assert.equal(market.validateRegionInput({ state: "California", postalCode: "94105", country: "United States" }), "");
  assert.equal(market.validateRegionInput({ state: "", postalCode: "SW1A 1AA", country: "United Kingdom" }), "");
  assert.match(market.validateRegionInput({ state: "", postalCode: "302001", country: "India" }), /outside India/);
  assert.match(market.validateRegionInput({ state: "", postalCode: "", country: "Canada" }), /postal/);
  assert.match(market.validateRegionInput({ state: "", postalCode: "94105", country: "" }), /country/);
});

test("a dollar payment request names its currency and the payer's address", () => {
  const { fields } = payuService.buildPaymentRequest({
    config: {
      payuKey: "merchantKey",
      payuSalt: "merchantSalt",
      payuEnvironment: "test",
      payuCallbackUrl: "https://shop.example/api/orders/payu/callback",
      publicWebOrigin: "https://shop.example",
    },
    order: {
      orderNumber: "HWH-ABC123-0A1B2C",
      total: 42.98,
      currency: "USD",
      customer: {
        firstName: "Jane",
        lastName: "Doe",
        email: "jane@example.com",
        phone: "14155550132",
        street: "1 Market St",
        city: "San Francisco",
        state: "California",
        postalCode: "94105",
        country: "United States",
      },
    },
    callbackUrl: "https://shop.example/api/orders/payu/callback",
  });
  assert.equal(fields.amount, "42.98");
  assert.equal(fields.transactionCurrency, "USD");
  assert.equal(fields.lastname, "Doe");
  assert.equal(fields.address1, "1 Market St");
  assert.equal(fields.country, "United States");
  assert.equal(fields.zipcode, "94105");
});

/** Stand-ins for the models `assertDatabaseMatchesMarket` reads. */
function fakeDatabase(t, { marker = null, rupeeOrders = false } = {}) {
  const writes = [];
  t.mock.method(StoreSetting, "findOne", () => ({ lean: async () => marker }));
  t.mock.method(StoreSetting, "updateOne", async (...args) => {
    writes.push(args);
    return {};
  });
  return {
    writes,
    Order: { exists: async () => (rupeeOrders ? { _id: 1 } : null) },
    Payment: { exists: async () => null },
  };
}

test("a new database is marked as the international store's", async (t) => {
  const database = fakeDatabase(t);
  await market.assertDatabaseMatchesMarket(database);
  assert.equal(database.writes.length, 1);
  assert.deepEqual(database.writes[0][1], { $setOnInsert: { value: "international" } });
});

test("the Indian store's database is refused", async (t) => {
  await assert.rejects(
    market.assertDatabaseMatchesMarket(fakeDatabase(t, { marker: { value: "india" } })),
    /belongs to the india store/,
  );
  // A database with rupee orders that was never marked is the Indian one too.
  const unmarked = fakeDatabase(t, { rupeeOrders: true });
  await assert.rejects(market.assertDatabaseMatchesMarket(unmarked), /belongs to the india store/);
  assert.equal(unmarked.writes.length, 0);
});

test("the store's own database is accepted without writing to it", async (t) => {
  const database = fakeDatabase(t, { marker: { value: "international" } });
  await market.assertDatabaseMatchesMarket(database);
  assert.equal(database.writes.length, 0);
});
