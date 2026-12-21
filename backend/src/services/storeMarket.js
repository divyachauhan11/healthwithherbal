/**
 * What differs between the two stores run from this code base.
 *
 * `STORE_CURRENCY=INR` is the Indian store: rupee prices, delivery in India
 * and abroad. `STORE_CURRENCY=USD` is the international store: dollar prices,
 * delivery outside India only. Both can share one database: amounts are kept
 * in rupees, products may also carry a USD price, and each order records the
 * currency it was charged in.
 *
 * Route handlers ask this module for prices, shipping and destinations
 * instead of branching on the currency themselves.
 */
const config = require("../config");
const { AppError } = require("../utils/appError");

const CURRENCY = config.storeCurrency;
const IS_INTERNATIONAL = CURRENCY === "USD";

/** Countries outside India that orders can be shipped to. */
const INTERNATIONAL_COUNTRIES = Object.freeze([
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "United Arab Emirates",
]);
/** Countries this store delivers to. */
const DESTINATION_COUNTRIES = Object.freeze(
  IS_INTERNATIONAL ? INTERNATIONAL_COUNTRIES : ["India", ...INTERNATIONAL_COUNTRIES],
);

/** Shipping fees in rupees, as charged by the Indian store. */
const SHIPPING_FEES_INR = Object.freeze({ standard: 0, express: 99, international_express: 450 });

/**
 * Orders charged in this store's currency. With both stores on one database,
 * revenue figures must not add rupees and dollars together. Orders placed
 * before the currency was recorded are rupee orders.
 */
const STORE_ORDERS_FILTER = Object.freeze(
  IS_INTERNATIONAL ? { currency: "USD" } : { currency: { $ne: "USD" } },
);

const roundMoney = (amount) => Number((Number(amount) || 0).toFixed(2));

/**
 * Convert an amount kept in rupees into this store's currency.
 * @param {number} inrAmount
 * @returns {number}
 */
function toStoreAmount(inrAmount) {
  return IS_INTERNATIONAL ? roundMoney(inrAmount / config.inrPerUsd) : roundMoney(inrAmount);
}

const hasAmount = (value) => value !== null && value !== undefined && Number(value) > 0;

/**
 * Selling and list price of a product in this store. The international store
 * uses the product's USD prices and converts the rupee prices of a product
 * that has none.
 * @param {{price: number, original: number, priceUsd?: number|null, originalUsd?: number|null}} product
 * @returns {{price: number, original: number, currency: string}}
 */
function storePrices(product) {
  if (!IS_INTERNATIONAL) {
    return { price: Number(product.price) || 0, original: Number(product.original) || 0, currency: CURRENCY };
  }
  const price = hasAmount(product.priceUsd) ? roundMoney(product.priceUsd) : toStoreAmount(product.price);
  const listPrice = hasAmount(product.originalUsd)
    ? roundMoney(product.originalUsd)
    : hasAmount(product.priceUsd)
      ? price
      : toStoreAmount(product.original);
  // A list price below the selling price would show a negative saving.
  return { price, original: Math.max(listPrice, price), currency: CURRENCY };
}

/**
 * A product as the storefront receives it: priced in this store's currency,
 * without the other store's price fields.
 * @param {object} product Lean product document.
 * @returns {object}
 */
function toStorefrontProduct(product) {
  // eslint-disable-next-line no-unused-vars
  const { priceUsd, originalUsd, legacyId, ...rest } = product;
  return {
    ...rest,
    ...storePrices(product),
    rating: Number(rest.rating) || 0,
    reviews: Number(rest.reviews) || 0,
    id: legacyId || rest._id,
  };
}

/**
 * A coupon with its rupee amounts (fixed discount, minimum order, discount
 * cap) expressed in this store's currency. Percentages are left alone.
 * @param {object} coupon Lean coupon document.
 * @returns {object}
 */
function toStoreCoupon(coupon) {
  if (!IS_INTERNATIONAL) return coupon;
  const converted = { ...coupon };
  if (coupon.discountType === "fixed") converted.discountValue = toStoreAmount(coupon.discountValue);
  if (coupon.minOrderAmount) converted.minOrderAmount = toStoreAmount(coupon.minOrderAmount);
  if (coupon.maxDiscountAmount) converted.maxDiscountAmount = toStoreAmount(coupon.maxDiscountAmount);
  return converted;
}

/**
 * Shipping fee of a method in this store's currency.
 * @param {"standard"|"express"|"international_express"} method
 * @returns {number}
 */
function shippingFee(method) {
  if (IS_INTERNATIONAL && config.internationalShippingUsd !== null) {
    return roundMoney(config.internationalShippingUsd);
  }
  return toStoreAmount(SHIPPING_FEES_INR[method] ?? 0);
}

const sameCountry = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/**
 * Resolve how an order to `country` is shipped and what that costs.
 * @param {string} country Destination country.
 * @param {string} [requestedMethod] Method chosen by the shopper.
 * @returns {{country: string, method: string, fee: number}} The destination
 *   as this store spells it, the shipping method and its fee.
 * @throws {AppError} 400 when this store does not deliver there, or the
 *   method does not fit the destination.
 */
function resolveShipping(country, requestedMethod) {
  const destination = DESTINATION_COUNTRIES.find((name) => sameCountry(name, country));
  if (!destination) {
    throw new AppError(
      IS_INTERNATIONAL && sameCountry(country, "India")
        ? "This store delivers outside India. Please order from our Indian store for delivery in India."
        : "We do not deliver to this country yet.",
      400,
    );
  }
  const domestic = destination === "India";
  const method = requestedMethod || (domestic ? "standard" : "international_express");
  if (domestic === (method === "international_express")) {
    throw new AppError("Choose a delivery option that matches the shipping destination.", 400);
  }
  return { country: destination, method, fee: shippingFee(method) };
}

/**
 * Digits of a customer phone number as this store keeps them: the last ten
 * digits in India (dropping +91 or a leading 0), the full number elsewhere.
 * @param {*} rawPhone
 * @returns {string}
 */
function normalizeStorePhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (IS_INTERNATIONAL) return digits.slice(0, 15);
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/** @returns {boolean} Whether normalised digits form an acceptable phone number here. */
function isValidStorePhone(digits) {
  return IS_INTERNATIONAL ? /^\d{7,15}$/.test(digits) : /^\d{10}$/.test(digits);
}

module.exports = {
  CURRENCY,
  IS_INTERNATIONAL,
  DESTINATION_COUNTRIES,
  STORE_ORDERS_FILTER,
  toStoreAmount,
  storePrices,
  toStorefrontProduct,
  toStoreCoupon,
  shippingFee,
  resolveShipping,
  normalizeStorePhone,
  isValidStorePhone,
};
