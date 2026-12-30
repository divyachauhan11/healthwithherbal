/**
 * The store's delivery charge, which an admin can change in the admin
 * portal (Settings > Shipping charges). There is one delivery option within
 * India and no free-delivery threshold; a charge of 0 makes delivery free,
 * and a free-shipping coupon waives the charge on an order.
 *
 * The charge is kept in the `store_settings` collection. Until an admin saves
 * one, the default from ./pricingService.js applies.
 */
const StoreSetting = require("../models/StoreSetting");
const pricingService = require("./pricingService");

/** `store_settings` key holding the delivery charge set in the admin portal. */
const DELIVERY_CHARGE_KEY = "deliveryCharge";
/** Delivery charge (INR) of an order within India until an admin sets another one. */
const DEFAULT_DELIVERY_CHARGE = pricingService.DOMESTIC_DELIVERY_CHARGE;
/** Highest delivery charge the admin portal accepts, to catch a mistyped amount. */
const MAX_DELIVERY_CHARGE = 5000;

const roundMoney = (amount) => Number((Number(amount) || 0).toFixed(2));

/**
 * A delivery charge as entered in the admin portal (0 makes delivery free).
 * @param {*} value
 * @returns {number|null} The charge rounded to paise, or null when it is not a valid amount.
 */
function parseDeliveryCharge(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return null;
  const charge = Number(value);
  if (!Number.isFinite(charge) || charge < 0 || charge > MAX_DELIVERY_CHARGE) return null;
  return roundMoney(charge);
}

/**
 * @returns {Promise<number>} The delivery charge in force: the one saved in
 *   the admin portal, otherwise the default.
 */
async function getDeliveryCharge() {
  const setting = await StoreSetting.findOne({ key: DELIVERY_CHARGE_KEY }).lean();
  return parseDeliveryCharge(setting?.value) ?? DEFAULT_DELIVERY_CHARGE;
}

/**
 * Delivery options of the store as shown to shoppers and charged on orders.
 * @param {object} [options]
 * @param {number} [options.deliveryCharge] Delivery charge within India.
 * @returns {Array<{method: string, name: string, price: number, estimatedDays: string, currency: string}>}
 */
function shippingOptions({ deliveryCharge = DEFAULT_DELIVERY_CHARGE } = {}) {
  return [
    {
      method: "standard",
      name: "Standard Delivery",
      price: roundMoney(deliveryCharge),
      estimatedDays: "3-5 business days",
      currency: "INR",
    },
  ];
}

module.exports = {
  DELIVERY_CHARGE_KEY,
  DEFAULT_DELIVERY_CHARGE,
  MAX_DELIVERY_CHARGE,
  parseDeliveryCharge,
  getDeliveryCharge,
  shippingOptions,
};
