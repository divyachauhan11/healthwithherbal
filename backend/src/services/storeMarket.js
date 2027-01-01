/**
 * What differs between the two stores run from this code base.
 *
 * `STORE_MARKET=india` (the default) is the Indian store: rupee prices and
 * delivery within India. `STORE_MARKET=international` is the international
 * store: US dollar prices and delivery to every country except India, by
 * free standard shipping or paid priority shipping.
 *
 * Each store is its own deployment with its own database, so every amount in
 * a database (prices, coupons, orders, payments) is in that store's currency
 * and nothing is converted. Route handlers ask this module for the shipping
 * options, the phone and address rules and the currency instead of branching
 * on the market themselves.
 */
const config = require("../config");
const StoreSetting = require("../models/StoreSetting");
const pricingService = require("./pricingService");

const IS_INTERNATIONAL = config.isInternationalStore;
const CURRENCY = config.storeCurrency;

/** `store_settings` key holding the priority shipping fee set in the admin portal. */
const PRIORITY_SHIPPING_FEE_KEY = "priorityShippingFee";
/** Priority shipping fee (USD) until an admin sets another one. */
const DEFAULT_PRIORITY_SHIPPING_FEE = 12.99;
/** Highest fee the admin portal accepts, to catch a slipped decimal point. */
const MAX_PRIORITY_SHIPPING_FEE = 500;

/** `store_settings` key holding the Indian store's delivery charge set in the admin portal. */
const DELIVERY_CHARGE_KEY = "deliveryCharge";
/** Delivery charge (INR) of an order within India until an admin sets another one. */
const DEFAULT_DELIVERY_CHARGE = pricingService.DOMESTIC_DELIVERY_CHARGE;
/** Highest delivery charge the admin portal accepts, to catch a mistyped amount. */
const MAX_DELIVERY_CHARGE = 5000;

/** `store_settings` key recording which store a database belongs to. */
const DATABASE_MARKET_KEY = "storeMarket";

const roundMoney = (amount) => Number((Number(amount) || 0).toFixed(2));
const sameText = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

/**
 * A shipping charge as entered in the admin portal.
 * @param {*} value
 * @param {number} max Highest amount accepted.
 * @returns {number|null} The charge rounded to two decimals, or null when it is not a valid amount.
 */
function parseCharge(value, max) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return null;
  const charge = Number(value);
  if (!Number.isFinite(charge) || charge < 0 || charge > max) return null;
  return roundMoney(charge);
}

/**
 * A priority shipping fee as entered in the admin portal.
 * @param {*} value
 * @returns {number|null} The fee rounded to cents, or null when it is not a valid amount.
 */
const parsePriorityShippingFee = (value) => parseCharge(value, MAX_PRIORITY_SHIPPING_FEE);

/**
 * The Indian store's delivery charge as entered in the admin portal (0 makes delivery free).
 * @param {*} value
 * @returns {number|null} The charge rounded to paise, or null when it is not a valid amount.
 */
const parseDeliveryCharge = (value) => parseCharge(value, MAX_DELIVERY_CHARGE);

/**
 * @returns {Promise<number>} The priority shipping fee in force: the one saved
 *   in the admin portal, otherwise the default.
 */
async function getPriorityShippingFee() {
  const setting = await StoreSetting.findOne({ key: PRIORITY_SHIPPING_FEE_KEY }).lean();
  return parsePriorityShippingFee(setting?.value) ?? DEFAULT_PRIORITY_SHIPPING_FEE;
}

/**
 * @returns {Promise<number>} The Indian store's delivery charge in force: the
 *   one saved in the admin portal, otherwise the default.
 */
async function getDeliveryCharge() {
  const setting = await StoreSetting.findOne({ key: DELIVERY_CHARGE_KEY }).lean();
  return parseDeliveryCharge(setting?.value) ?? DEFAULT_DELIVERY_CHARGE;
}

/**
 * The charge an admin can change in this store, as the options that
 * {@link shippingOptions} and {@link resolveOrderShipping} take: the delivery
 * charge in the Indian store, the priority shipping fee in the international one.
 * @returns {Promise<{deliveryCharge: number}|{priorityFee: number}>}
 */
async function getShippingCharges() {
  return IS_INTERNATIONAL
    ? { priorityFee: await getPriorityShippingFee() }
    : { deliveryCharge: await getDeliveryCharge() };
}

/**
 * Delivery options of this store, cheapest first, as shown to shoppers and
 * charged on orders.
 * @param {object} [options]
 * @param {number} [options.priorityFee] Priority shipping fee (international store).
 * @param {number} [options.deliveryCharge] Delivery charge within India (Indian store).
 * @returns {Array<{method: string, name: string, price: number, estimatedDays: string, currency: string}>}
 */
function shippingOptions({
  priorityFee = DEFAULT_PRIORITY_SHIPPING_FEE,
  deliveryCharge = DEFAULT_DELIVERY_CHARGE,
} = {}) {
  if (!IS_INTERNATIONAL) {
    return [
      {
        method: "standard",
        name: "Standard Delivery",
        price: roundMoney(deliveryCharge),
        estimatedDays: "3-5 business days",
        currency: CURRENCY,
      },
    ];
  }
  return [
    {
      method: "standard",
      name: "Standard Shipping",
      price: 0,
      estimatedDays: "10-25 business days",
      currency: CURRENCY,
    },
    {
      method: "priority",
      name: "Priority Shipping",
      price: roundMoney(priorityFee),
      estimatedDays: "3-7 business days",
      currency: CURRENCY,
    },
  ];
}

/**
 * Whether this store delivers to a country. The Indian store's checkout is
 * for India; the international store delivers everywhere else.
 * @param {string} country
 * @returns {boolean}
 */
function deliversTo(country) {
  const name = String(country || "").trim();
  if (!name) return false;
  return IS_INTERNATIONAL ? !sameText(name, "India") : true;
}

/**
 * How an order to `country` is shipped and what that costs, before coupons.
 * @param {object} options
 * @param {string} options.country Destination country.
 * @param {string} [options.requestedMethod] Method chosen by the shopper.
 * @param {number} [options.priorityFee] Priority shipping fee (international store).
 * @param {number} [options.deliveryCharge] Delivery charge within India (Indian store).
 * @returns {{method: string, fee: number}|{error: string}}
 */
function resolveOrderShipping({ country, requestedMethod, priorityFee, deliveryCharge }) {
  if (!IS_INTERNATIONAL) {
    const isDomestic = sameText(country, "India");
    const method = pricingService.resolveShippingMethod({ requestedMethod, isDomestic });
    if (!method) return { error: "Choose a delivery option that matches the shipping destination." };
    const fee = isDomestic
      ? shippingOptions({ deliveryCharge })[0].price
      : pricingService.deliveryChargeFor({ isDomestic });
    return { method, fee };
  }
  if (!deliversTo(country)) {
    return {
      error: sameText(country, "India")
        ? "This store delivers outside India. Please order from our Indian store for delivery within India."
        : "Please choose the country your order should be delivered to.",
    };
  }
  const options = shippingOptions({ priorityFee });
  const option = options.find((item) => item.method === (requestedMethod || "standard"));
  if (!option) return { error: "Choose Standard Shipping or Priority Shipping for this order." };
  return { method: option.method, fee: option.price };
}

/**
 * Digits of a customer phone number as this store keeps them: the last ten
 * digits in India (dropping +91 or a leading 0), the full number with its
 * country code elsewhere.
 * @param {*} rawPhone
 * @returns {string}
 */
function normalizePhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (IS_INTERNATIONAL) return digits.slice(0, 15);
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * @param {string} digits Result of {@link normalizePhone}.
 * @returns {boolean} Whether the digits are a complete phone number here.
 */
function isValidPhone(digits) {
  return IS_INTERNATIONAL ? /^\d{7,15}$/.test(digits) : /^\d{10}$/.test(digits);
}

/** How a phone number is asked for in validation messages. */
const PHONE_HINT = IS_INTERNATIONAL
  ? "a valid mobile number including the country code"
  : "a valid 10-digit mobile number";

/**
 * A stored phone number with its international prefix, as kept on addresses.
 * @param {string} digits Result of {@link normalizePhone}.
 * @returns {string} "" when there is no number.
 */
function phoneWithPrefix(digits) {
  if (!digits) return "";
  return IS_INTERNATIONAL ? `+${digits}` : `+91${digits}`;
}

/**
 * MongoDB conditions matching the forms a phone number may be stored in.
 * @param {string} digits Result of {@link normalizePhone}.
 * @returns {object[]}
 */
function phoneMatchConditions(digits) {
  if (IS_INTERNATIONAL) return [{ phone: digits }, { phone: `+${digits}` }];
  return [{ phone: digits }, { phone: `+91${digits}` }, { phone: new RegExp(`${digits}$`) }];
}

/**
 * Check a delivery phone number. The international store ships by post,
 * which needs a mobile number on every parcel.
 * @param {string} phone
 * @returns {string} A message for the customer, or "" when the number is acceptable here.
 */
function validatePhoneInput(phone) {
  if (IS_INTERNATIONAL) {
    return isValidPhone(normalizePhone(phone))
      ? ""
      : "Enter a valid mobile number including the country code. It is required to ship your order.";
  }
  return /^(?:\+?91[ -]?)?[6-9]\d{9}$/.test(String(phone || "").trim())
    ? ""
    : "Enter a valid 10-digit Indian mobile number, optionally with +91.";
}

/**
 * Check the state, postal code and country of a delivery address.
 * @param {object} address
 * @param {string} [address.state]
 * @param {string} address.postalCode
 * @param {string} address.country
 * @returns {string} A message for the customer, or "" when they are acceptable here.
 */
function validateRegionInput({ state, postalCode, country }) {
  const cleanCountry = String(country || "").trim();
  const cleanPostalCode = String(postalCode || "").trim();
  const cleanState = String(state || "").trim();
  const placePattern = /^(?=.*\p{L})[\p{L}\p{M} .'’-]+$/u;

  if (IS_INTERNATIONAL) {
    if (!placePattern.test(cleanCountry) || cleanCountry.length > 80) return "Select the country for this address.";
    if (sameText(cleanCountry, "India")) {
      return "This store delivers outside India. Please use our Indian store for delivery within India.";
    }
    if (cleanState && (!/^(?=.*[\p{L}\p{N}])[\p{L}\p{M}\p{N} .'’-]+$/u.test(cleanState) || cleanState.length > 80)) {
      return "Enter a valid state, province or region (up to 80 characters).";
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{1,11}$/.test(cleanPostalCode)) {
      return "Enter a valid postal / ZIP code for the selected country.";
    }
    return "";
  }

  if (!placePattern.test(cleanState) || cleanState.length > 80) return "Select the state for this address.";
  const postalPattern = cleanCountry === "India" ? /^[1-9]\d{5}$/ : /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/;
  if (!postalPattern.test(cleanPostalCode)) {
    return cleanCountry === "India"
      ? "Enter a valid 6-digit Indian PIN code."
      : "Enter a valid postal code for the selected country.";
  }
  if (cleanCountry !== "India") return "We currently deliver within India only.";
  return "";
}

/**
 * Make sure this deployment is not pointed at the other store's database.
 *
 * The first start against a database records which store it belongs to; a
 * later start for the other store is refused. An international deployment
 * also refuses a database that already holds rupee orders or payments, which
 * is what the Indian store's database looks like before it was ever marked.
 * Sharing a database would show rupee prices as dollars and mix the two
 * stores' orders.
 * @param {object} models
 * @param {import("mongoose").Model} models.Order
 * @param {import("mongoose").Model} models.Payment
 * @returns {Promise<void>}
 * @throws {Error} When the database belongs to the other store.
 */
async function assertDatabaseMatchesMarket({ Order, Payment }) {
  const market = config.storeMarket;
  const refuse = (found) =>
    new Error(
      `This database belongs to the ${found} store, but STORE_MARKET is "${market}". ` +
        "Each store needs its own MONGODB_URI.",
    );

  const marker = await StoreSetting.findOne({ key: DATABASE_MARKET_KEY }).lean();
  if (marker?.value) {
    if (marker.value !== market) throw refuse(marker.value);
    return;
  }
  if (IS_INTERNATIONAL) {
    const hasRupeeRecords =
      (await Order.exists({ currency: "INR" })) || (await Payment.exists({ currency: "INR" }));
    if (hasRupeeRecords) throw refuse("india");
  }
  await StoreSetting.updateOne(
    { key: DATABASE_MARKET_KEY },
    { $setOnInsert: { value: market } },
    { upsert: true },
  );
}

module.exports = {
  IS_INTERNATIONAL,
  CURRENCY,
  PRIORITY_SHIPPING_FEE_KEY,
  DEFAULT_PRIORITY_SHIPPING_FEE,
  MAX_PRIORITY_SHIPPING_FEE,
  DELIVERY_CHARGE_KEY,
  DEFAULT_DELIVERY_CHARGE,
  MAX_DELIVERY_CHARGE,
  PHONE_HINT,
  parsePriorityShippingFee,
  parseDeliveryCharge,
  getPriorityShippingFee,
  getDeliveryCharge,
  getShippingCharges,
  shippingOptions,
  deliversTo,
  resolveOrderShipping,
  normalizePhone,
  isValidPhone,
  phoneWithPrefix,
  phoneMatchConditions,
  validatePhoneInput,
  validateRegionInput,
  assertDatabaseMatchesMarket,
};
