/**
 * The store's delivery option and its charge as shown to shoppers. The
 * charge is set in the admin portal (Settings > Shipping charges) and
 * reaches the storefront with the store data (`/store/init`). The API always
 * works out the charge itself when an order is placed.
 */

/** Delivery options shown until the store data arrives with the charge in force. */
export const DEFAULT_SHIPPING_OPTIONS = Object.freeze([
  Object.freeze({ method: "standard", name: "Standard Delivery", price: 100, estimatedDays: "3-5 business days" }),
]);

/**
 * Delivery options from a `/store/init` payload, or the defaults when the
 * payload has none (an older API, or a cached copy from before they existed).
 * @param {{options?: object[]}|null|undefined} shippingConfig
 * @returns {Array<{method: string, name: string, price: number, estimatedDays: string}>}
 */
export function shippingOptionsFrom(shippingConfig) {
  const options = Array.isArray(shippingConfig?.options)
    ? shippingConfig.options
        .filter((option) => option && typeof option.method === "string" && option.name)
        .map((option) => ({
          method: option.method,
          name: String(option.name),
          price: Math.max(0, Number(option.price) || 0),
          estimatedDays: String(option.estimatedDays || ""),
        }))
    : [];
  return options.length ? options : DEFAULT_SHIPPING_OPTIONS.map((option) => ({ ...option }));
}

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
  return `₹${Number.isInteger(value) ? value : value.toFixed(2)}`;
}

/**
 * Texts about the delivery charge. A charge of 0 reads as free delivery.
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
