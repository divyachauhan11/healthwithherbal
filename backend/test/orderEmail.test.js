const test = require("node:test");
const assert = require("node:assert/strict");

// The config module validates the environment when it is first loaded.
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/unit-tests";
process.env.WEB_ORIGIN = "https://shop.example";
const {
  buildOrderConfirmationHtml,
  buildOrderConfirmationText,
  sendOrderConfirmationOnce,
} = require("../src/services/orderEmailService");

const order = (overrides = {}) => ({
  _id: "order-1",
  orderNumber: "HWH-AAA-111111",
  createdAt: new Date(),
  currency: "INR",
  customer: {
    firstName: "Asha",
    lastName: "Rao",
    email: "asha@example.com",
    phone: "9876543210",
    street: "12 MG Road",
    city: "Jaipur",
    state: "Rajasthan",
    postalCode: "302001",
    country: "India",
  },
  items: [
    {
      title: "Amla Hair Oil",
      brand: "Dabur",
      image: "https://res.cloudinary.com/demo/image/upload/v1/shop/oil.jpg",
      quantity: 2,
      unitPrice: 99,
      lineTotal: 198,
    },
    { title: "Amalaki Tablets", brand: "Himalaya", image: "", quantity: 1, unitPrice: 292, lineTotal: 292 },
  ],
  subtotal: 490,
  discount: 49,
  couponCode: "WELCOME10",
  shipping: 100,
  shippingMethod: "standard",
  total: 541,
  paymentMode: "UPI",
  ...overrides,
});

/** Stand-in for the Order model that records the claim like MongoDB would. */
function fakeOrderModel(initial = null) {
  const state = { sentAt: initial, updates: 0 };
  return {
    state,
    findOneAndUpdate(filter, update) {
      const free = state.sentAt === null;
      if (free) state.sentAt = update.$set.confirmationEmailSentAt;
      return { select: () => ({ lean: async () => (free ? { _id: filter._id } : null) }) };
    },
    async updateOne(_filter, update) {
      state.updates += 1;
      state.sentAt = update.$set.confirmationEmailSentAt;
    },
  };
}

test("the email lists the order, its items, the amounts and the address", () => {
  const html = buildOrderConfirmationHtml(order());
  const text = buildOrderConfirmationText(order());
  for (const body of [html, text]) {
    assert.match(body, /HWH-AAA-111111/);
    assert.match(body, /Amla Hair Oil/);
    assert.match(body, /Amalaki Tablets/);
    assert.match(body, /₹198\.00/);
    assert.match(body, /Discount \(WELCOME10\)/);
    assert.match(body, /- ₹49\.00/);
    assert.match(body, /Delivery/);
    assert.doesNotMatch(body, /Standard delivery/);
    assert.match(body, /₹541\.00/);
    assert.match(body, /Paid online · UPI/);
    assert.match(body, /12 MG Road/);
    assert.match(body, /302001/);
    assert.match(body, /https:\/\/shop\.example\/account/);
  }
  assert.match(html, /Hello Asha/);
  assert.match(html, /upload\/w_128,h_128,c_pad,b_white,f_jpg,q_auto\/v1\/shop\/oil\.jpg/, "photo is resized for email");
});

test("free delivery and no discount are shown plainly", () => {
  const text = buildOrderConfirmationText(order({ discount: 0, couponCode: "", shipping: 0, total: 490, paymentMode: "" }));
  assert.match(text, /^Delivery: Free$/m);
  assert.doesNotMatch(text, /Discount/);
  assert.match(text, /Payment: Paid online\n/);
});

test("customer-entered text cannot inject HTML", () => {
  const html = buildOrderConfirmationHtml(
    order({
      orderNote: '<img src=x onerror="alert(1)">',
      customer: { ...order().customer, firstName: "<b>Asha</b>", street: "<script>alert(1)</script>" },
    }),
  );
  assert.doesNotMatch(html, /<script>|<b>Asha|<img src=x/);
  assert.match(html, /&lt;script&gt;/);
});

test("the email is sent once, however many times the payment is reported", async () => {
  const OrderModel = fakeOrderModel();
  const sent = [];
  const send = async (value) => sent.push(value.orderNumber);
  const results = await Promise.all([
    sendOrderConfirmationOnce(order(), { OrderModel, send }),
    sendOrderConfirmationOnce(order(), { OrderModel, send }),
  ]);
  assert.deepEqual(results.sort(), [false, true]);
  assert.deepEqual(sent, ["HWH-AAA-111111"]);
  assert.equal(await sendOrderConfirmationOnce(order(), { OrderModel, send }), false);
});

test("a failed send is released so the next notification retries", async () => {
  const OrderModel = fakeOrderModel();
  await assert.rejects(
    sendOrderConfirmationOnce(order(), { OrderModel, send: async () => { throw new Error("Brevo is down"); } }),
    /Brevo is down/,
  );
  assert.equal(OrderModel.state.sentAt, null);
  assert.equal(await sendOrderConfirmationOnce(order(), { OrderModel, send: async () => {} }), true);
});

test("an old order is not emailed when PayU re-sends its notification", async () => {
  const OrderModel = fakeOrderModel();
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  let sends = 0;
  const result = await sendOrderConfirmationOnce(order({ createdAt: twoDaysAgo }), {
    OrderModel,
    send: async () => { sends += 1; },
  });
  assert.equal(result, false);
  assert.equal(sends, 0);
  assert.equal(OrderModel.state.sentAt, null);
});
