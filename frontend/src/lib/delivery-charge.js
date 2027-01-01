/**
 * The Indian store's delivery charge as shown to shoppers. The amount is set
 * in the admin portal (Settings > Shipping charges) and reaches the
 * storefront with the store's delivery options.
 */

import { money } from "./money";
import { CURRENCY_SYMBOL, DEFAULT_SHIPPING_OPTIONS } from "./store-market";

/**
 * Charge of the store's standard delivery option.
 * @param {Array<{method?: string, price?: number|string}>} [shippingOptions] Delivery options from the
 *   store data; the built-in defaults are used until they arrive.
 * @returns {number}
 */
export function standardDeliveryCharge(shippingOptions) {
  const options = Array.isArray(shippingOptions) && shippingOptions.length ? shippingOptions : DEFAULT_SHIPPING_OPTIONS;
  const standard = options.find((option) => option.method === "standard") || options[0];
  return Math.max(0, Number(standard?.price) || 0);
}

/**
 * A charge as written in a sentence: whole amounts without decimals (`₹100`),
 * others with two (`₹99.50`).
 * @param {number|string} amount
 * @returns {string}
 */
export function chargeLabel(amount) {
  const value = Number(amount) || 0;
  return Number.isInteger(value) ? `${CURRENCY_SYMBOL}${value}` : money(value);
}

/**
 * Texts about the Indian store's delivery charge. A charge of 0 reads as
 * free delivery.
 * @param {object[]} [shippingOptions] Delivery options from the store data.
 * @returns {{strip: string, product: string, reminder: string, summary: string, detail: string}}
 *   `strip` for the home page, `product` for product pages, the others for the shipping policy.
 */
export function deliveryChargeCopy(shippingOptions) {
  const charge = standardDeliveryCharge(shippingOptions);
  if (charge === 0) {
    return {
      strip: "Free delivery on every order",
      product: "Free delivery on every order",
      reminder: "Free delivery on every order",
      summary: "Delivery is free on every order.",
      detail: "Delivery is free on every order, whatever the order value.",
    };
  }
  const label = chargeLabel(charge);
  return {
    strip: `Flat ${label} on every order`,
    product: `Flat ${label} delivery charge per order`,
    reminder: `Flat ${label} delivery charge`,
    summary: `A flat delivery charge of ${label} applies to every order.`,
    detail: `A flat delivery charge of ${label} is added to every order, whatever the order value.`,
  };
}
