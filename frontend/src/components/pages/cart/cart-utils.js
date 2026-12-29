/**
 * Pure helpers shared by the cart drawer (and the checkout totals).
 */

import { formatMoney, groupedMoney, plainMoney } from "@/lib/money";
import { DEFAULT_SHIPPING_OPTIONS, IS_INTERNATIONAL_STORE, STORE_LOCALE } from "@/lib/store-market";

/** Delay (ms) before the drawer pushes cart changes to the backend. */
export const CART_SYNC_DELAY_MS = 600;

/**
 * Format an amount in the drawer's style: `Rs. 1,139.00` in the Indian
 * store, `$1,139.00` in the international store.
 * @param {number|string} val
 * @returns {string}
 */
export const formatPrice = (val) => {
  const num = Number(val || 0);
  if (IS_INTERNATIONAL_STORE) return formatMoney(num);
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

/**
 * A coupon amount as stored, in the drawer's style: `Rs. 150` or `$5.00`.
 * @param {number|string} value
 * @returns {string}
 */
export const amountLabel = (value) =>
  IS_INTERNATIONAL_STORE ? plainMoney(value) : `Rs. ${value}`;

/**
 * MRP shown by the drawer: the product's `original` price, or the selling
 * price plus 25% when none is set.
 * @param {object} product
 * @returns {number}
 */
export const cartListPrice = (product) =>
  Number(product.original || product.price * 1.25);

/**
 * Size label shown under a line item (weight, or a category fallback).
 * @param {object} product
 * @returns {string}
 */
export const cartWeightLabel = (product) =>
  product.weightG
    ? `${product.weightG}g`
    : product.category === "Skin Care"
      ? "50ml"
      : product.category === "Joint Care"
        ? "60 capsules"
        : "100g";

/**
 * Group the cart's product IDs (one entry per unit) into priced line items.
 * Products are matched by `id`, `legacyId` or `_id`; unknown IDs are skipped.
 * @param {Array<string|number>} cart
 * @param {object[]} products
 * @returns {{product: object, quantity: number, originalPrice: number, sellingPrice: number, totalOriginal: number, totalSelling: number, weight: string}[]}
 */
export function buildCartLineItems(cart, products) {
  return Array.from(new Set(cart))
    .map((id) => {
      const prod = products.find(
        (p) => p.id === id || p.legacyId === id || p._id === id,
      );
      if (!prod) return null;
      const quantity = cart.filter((item) => item === id).length;
      const originalPrice = cartListPrice(prod);
      const sellingPrice = Number(prod.price);

      return {
        product: prod,
        quantity,
        originalPrice,
        sellingPrice,
        totalOriginal: originalPrice * quantity,
        totalSelling: sellingPrice * quantity,
        weight: cartWeightLabel(prod),
      };
    })
    .filter(Boolean);
}

/**
 * Sum one numeric field across line items.
 * @param {object[]} lineItems
 * @param {"totalOriginal"|"totalSelling"} field
 * @returns {number}
 */
export const sumLineItems = (lineItems, field) =>
  lineItems.reduce((sum, item) => sum + item[field], 0);

/**
 * Items payload for the background cart sync.
 * @param {object[]} lineItems Drawer line items.
 * @returns {{productId: string|number, quantity: number}[]}
 */
export const toCartSyncItems = (lineItems) =>
  lineItems.map((li) => ({
    productId: li.product.legacyId || li.product.id,
    quantity: li.quantity,
  }));

/**
 * Discount a coupon gives on a subtotal: nothing below its minimum order
 * amount, a percentage (capped at `maxDiscountAmount` when set, as the
 * backend does) or a fixed amount (never more than the subtotal).
 * Free-shipping coupons discount nothing here.
 * @param {object|null} coupon Validated coupon.
 * @param {number} subtotal Subtotal at selling prices.
 * @returns {number}
 */
export function couponDiscountFor(coupon, subtotal) {
  if (!coupon) return 0;
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    return 0;
  }
  if (coupon.discountType === "percent") {
    const pct = (subtotal * coupon.discountValue) / 100;
    return coupon.maxDiscountAmount
      ? Math.min(pct, coupon.maxDiscountAmount)
      : pct;
  }
  if (coupon.discountType === "fixed") {
    return Math.min(coupon.discountValue, subtotal);
  }
  return 0;
}

/**
 * Delivery charge added to every order within India. There is no
 * free-delivery threshold; the API applies the same amount when the order is
 * placed (`DOMESTIC_DELIVERY_CHARGE` in backend/src/services/pricingService.js).
 */
export const DELIVERY_CHARGE = 100;

/**
 * Shipping charge for the chosen option; free with a free-shipping coupon.
 * @param {{price?: number|string}} shippingOption
 * @param {object|null} coupon
 * @returns {number}
 */
export const shippingCostFor = (shippingOption, coupon) =>
  coupon?.discountType === "free_shipping"
    ? 0
    : Math.max(0, Number(shippingOption.price) || 0);

/** The one delivery option within India, used in the bag and at checkout. */
export const DOMESTIC_SHIPPING_OPTION = Object.freeze({
  method: "standard",
  name: "Standard Delivery",
  price: DELIVERY_CHARGE,
  estimatedDays: "3-5 business days",
});

/**
 * Delivery option a bag starts with: the Indian store's only option, or the
 * international store's free Standard Shipping.
 */
export const DEFAULT_SHIPPING_OPTION = IS_INTERNATIONAL_STORE
  ? DEFAULT_SHIPPING_OPTIONS[0]
  : DOMESTIC_SHIPPING_OPTION;

/**
 * Default shipping option for a destination country (a new object per call).
 * The international store charges the same whatever the country.
 * @param {string} country
 * @returns {{method: string, name: string, price: number, estimatedDays: string}}
 */
export const defaultShippingOptionFor = (country) =>
  IS_INTERNATIONAL_STORE
    ? { ...DEFAULT_SHIPPING_OPTIONS[0] }
    : country === "India"
      ? { ...DOMESTIC_SHIPPING_OPTION }
      : { method: "international_express", name: "International Express", price: 450, estimatedDays: "7-10 business days" };

/**
 * Estimated delivery shown under a bag item. The Indian store shows a window
 * 3 to 5 days from now as "21 November" labels; the international store
 * shows the delivery time of the chosen shipping option as `text`.
 * @param {{name?: string, estimatedDays?: string}} [shippingOption] Chosen delivery option.
 * @returns {{start: string, end: string, text?: string}}
 */
export function estimateDeliveryWindow(shippingOption) {
  const today = new Date();
  const d1 = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000);
  const d2 = new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000);
  const opts = { day: "numeric", month: "long" };
  const window = {
    start: d1.toLocaleDateString("en-IN", opts),
    end: d2.toLocaleDateString("en-IN", opts),
  };
  if (!IS_INTERNATIONAL_STORE) return window;
  const option = shippingOption?.estimatedDays ? shippingOption : DEFAULT_SHIPPING_OPTIONS[0];
  return { ...window, text: `Estimated delivery in ${option.estimatedDays} with ${option.name}.` };
}

/**
 * Up to five products to recommend: those not in the cart, or the whole
 * catalogue when fewer than four remain.
 * @param {object[]} products
 * @param {Array<string|number>} cart
 * @returns {object[]}
 */
export function pickRecommendedProducts(products, cart) {
  const inCartIds = new Set(cart);
  const available = products.filter(
    (p) => !inCartIds.has(p.id) && !inCartIds.has(p.legacyId),
  );
  return (available.length >= 4 ? available : products).slice(0, 5);
}

/**
 * Normalize backend coupons into the drawer's offer chips.
 * @param {object[]|null|undefined} coupons
 * @returns {{code: string, discountType: string, discountValue: number, minOrderAmount: number, description: string}[]}
 */
export const toCouponOffers = (coupons) =>
  (coupons || []).map((c) => ({
    code: c.code,
    discountType: c.discountType || "percent",
    discountValue: Number(c.discountValue) || 0,
    minOrderAmount: Number(c.minOrderAmount) || 0,
    maxDiscountAmount: Number(c.maxDiscountAmount) || 0,
    expiresAt: c.expiresAt || null,
    description: c.description || "",
  }));

/** Amount with digit grouping, e.g. `₹1,499` or `$25`. */
const rupees = groupedMoney;

/**
 * What a coupon gives, in words, e.g. `10% off (up to ₹200)`, `₹150 off`
 * or `Free shipping`.
 * @param {{discountType: string, discountValue: number, maxDiscountAmount?: number}} coupon
 * @returns {string}
 */
export const couponHeadline = (coupon) =>
  coupon.discountType === "percent"
    ? `${Number(coupon.discountValue) || 0}% off${Number(coupon.maxDiscountAmount) > 0 ? ` (up to ${rupees(coupon.maxDiscountAmount)})` : ""}`
    : coupon.discountType === "free_shipping"
      ? "Free shipping"
      : `${rupees(coupon.discountValue)} off`;

/**
 * Conditions of a coupon shown under its description: the minimum order and
 * the last day it is valid.
 * @param {{minOrderAmount?: number, expiresAt?: string|Date|null}} coupon
 * @returns {string[]}
 */
export function couponTerms(coupon) {
  const terms = [];
  if (Number(coupon.minOrderAmount) > 0) {
    terms.push(`On orders of ${rupees(coupon.minOrderAmount)} or more`);
  }
  const expiry = coupon.expiresAt ? new Date(coupon.expiresAt) : null;
  if (expiry && !Number.isNaN(expiry.getTime())) {
    // Expiry dates are stored as UTC calendar dates.
    terms.push(`Valid till ${expiry.toLocaleDateString(STORE_LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`);
  }
  return terms;
}

/**
 * Coupon value as an "... OFF" label, e.g. `10% OFF` or `Rs. 150 OFF`.
 * @param {{discountType: string, discountValue: number}} coupon
 * @param {string} freeShippingLabel Label used for free-shipping coupons.
 * @returns {string}
 */
export const couponOffLabel = (coupon, freeShippingLabel) =>
  coupon.discountType === "percent"
    ? `${coupon.discountValue}% OFF`
    : coupon.discountType === "free_shipping"
      ? freeShippingLabel
      : `${amountLabel(coupon.discountValue)} OFF`;

/**
 * What a coupon saves, for the "applied" message, e.g. `10%` or `Rs. 150`.
 * @param {{discountType: string, discountValue: number}} coupon
 * @returns {string}
 */
export const couponSavingsLabel = (coupon) =>
  coupon.discountType === "percent"
    ? `${coupon.discountValue}%`
    : coupon.discountType === "free_shipping"
      ? "Free Shipping"
      : amountLabel(coupon.discountValue);

/**
 * One-line postal address (line1, line2, city, state, PIN, country).
 * @param {object} address Saved address.
 * @returns {string}
 */
export const formatAddressOneLine = (address) =>
  [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.postalCode,
    address.country,
  ].filter(Boolean).join(", ");
