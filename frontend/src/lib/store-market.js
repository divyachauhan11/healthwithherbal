/**
 * Which store this build is, and what differs between the two.
 *
 * The same code is built twice: the Indian store (rupees, delivery within
 * India) and the international store (US dollars, delivery outside India).
 * `NEXT_PUBLIC_STORE_MARKET` picks the store when the site is built and must
 * match `STORE_MARKET` of the API it talks to. Each store has its own API
 * and database, so every amount the API sends is already in this store's
 * currency.
 *
 * The API enforces the same rules (backend/src/services/storeMarket.js);
 * this module only keeps forms, labels and texts in step with it.
 */

/** "india" or "international". */
export const STORE_MARKET =
  String(process.env.NEXT_PUBLIC_STORE_MARKET || "").toLowerCase() === "international"
    ? "international"
    : "india";

/** Whether this build is the international (US dollar) store. */
export const IS_INTERNATIONAL_STORE = STORE_MARKET === "international";

/**
 * Whether a `/store/init` payload comes from the other store's API, which
 * means this build is connected to the wrong API: its prices are in another
 * currency and must not be shown.
 * @param {{market?: string}|null|undefined} storeInit
 * @returns {boolean}
 */
export const isOtherStoreData = (storeInit) =>
  typeof storeInit?.market === "string" && storeInit.market !== STORE_MARKET;

/** Currency code of every amount in this store. */
export const STORE_CURRENCY = IS_INTERNATIONAL_STORE ? "USD" : "INR";

/** Symbol of this store's currency. */
export const CURRENCY_SYMBOL = IS_INTERNATIONAL_STORE ? "$" : "₹";

/** Locale used for digit grouping and dates. */
export const STORE_LOCALE = IS_INTERNATIONAL_STORE ? "en-US" : "en-IN";

/** Inbox shown on the contact page. */
export const CONTACT_EMAIL = IS_INTERNATIONAL_STORE
  ? "healthwithherbalindia@gmail.com"
  : "healthwithherbal.sales@gmail.com";

/** Domain this store is served from, as written in its policies. */
export const SITE_DOMAIN = IS_INTERNATIONAL_STORE ? "healthwithherbal.com" : "healthwithherbal.in";

/**
 * Public address of this store, without a trailing slash; used by the
 * sitemap and robots.txt. `NEXT_PUBLIC_SITE_URL` replaces the default when a
 * store is served from another address (a staging site, for example).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || `https://${SITE_DOMAIN}`).replace(/\/+$/, "");

/** Country of an address form before the customer picks one. */
export const DEFAULT_COUNTRY = IS_INTERNATIONAL_STORE ? "" : "India";

/**
 * Delivery options shown until the API's `/store/init` answer arrives, which
 * carries the charges in force (the Indian store's delivery charge and the
 * international store's priority fee are set in the admin portal). The API
 * always works out the charge itself when an order is placed.
 */
export const DEFAULT_SHIPPING_OPTIONS = Object.freeze(
  IS_INTERNATIONAL_STORE
    ? [
        Object.freeze({ method: "standard", name: "Standard Shipping", price: 0, estimatedDays: "10-25 business days" }),
        Object.freeze({ method: "priority", name: "Priority Shipping", price: 12.99, estimatedDays: "3-7 business days" }),
      ]
    : [
        Object.freeze({ method: "standard", name: "Standard Delivery", price: 100, estimatedDays: "3-5 business days" }),
      ],
);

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

const SHIPPING_METHOD_NAMES = Object.freeze({
  standard: IS_INTERNATIONAL_STORE ? "Standard Shipping" : "Standard Delivery",
  priority: "Priority Shipping",
  express: "Express Delivery",
  international_express: "International Express",
});

/**
 * Name of the delivery option an order was placed with, for order pages of
 * the international store, where the customer chose it. The Indian store
 * has a single option, so its order pages do not name it.
 * @param {{shippingMethod?: string}|null|undefined} order
 * @returns {string} "" when there is nothing to show.
 */
export function orderShippingName(order) {
  if (!IS_INTERNATIONAL_STORE) return "";
  return SHIPPING_METHOD_NAMES[order?.shippingMethod] || "";
}

/** Phone number rules of this store (HTML `pattern`, hints and limits). */
export const PHONE_RULES = Object.freeze(
  IS_INTERNATIONAL_STORE
    ? {
        minDigits: 7,
        maxDigits: 15,
        // "-", "(" and ")" are escaped inside [...]: browsers compile patterns
        // with the regex `v` flag and ignore a pattern that does not compile.
        pattern: "\\+?(?:[ \\(\\)\\-]*[0-9]){7,15}[ \\(\\)\\-]*",
        title: "Enter your mobile number including the country code, e.g. +1 415 555 0132.",
        placeholder: "Mobile number with country code",
        loginPlaceholder: "Enter email or mobile number",
        invalidMessage: "Please enter a valid mobile number including the country code.",
      }
    : {
        minDigits: 10,
        maxDigits: 10,
        pattern: "(?:\\+?91[ \\-]?)?[6-9][0-9]{9}",
        title: "Enter a valid 10-digit Indian mobile number, optionally with +91.",
        placeholder: "10-digit mobile number",
        loginPlaceholder: "Enter email or 10-digit mobile",
        invalidMessage: "Please enter a valid 10-digit mobile number.",
      },
);

/**
 * Digits of a phone number typed into the sign-up form. In India a country
 * code ("91") or trunk prefix ("0") in front of the ten digits is dropped;
 * elsewhere the full number, country code included, is kept.
 * @param {string} value Raw input value.
 * @returns {string}
 */
export function normalizePhoneDigits(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (IS_INTERNATIONAL_STORE) return digits.slice(0, PHONE_RULES.maxDigits);
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/**
 * A stored phone number for display: "+91 9876543210" in India, the number
 * with a leading "+" elsewhere.
 * @param {string} phone
 * @returns {string} "" when there is no phone number.
 */
export function formatPhoneForDisplay(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  return IS_INTERNATIONAL_STORE ? `+${digits}` : `+91 ${digits.slice(-10)}`;
}

/** Short delivery texts shown on the home page and product pages. */
export const DELIVERY_COPY = Object.freeze(
  IS_INTERNATIONAL_STORE
    ? {
        stripTitle: "Worldwide delivery",
        productTitle: "Free standard shipping worldwide",
        returnsTitle: "Tracked delivery",
        returnsCaption: "Tracking details are sent once your order ships",
      }
    : {
        stripTitle: "Delivery across India",
        productTitle: "Delivery across India",
        returnsTitle: "Easy returns",
        returnsCaption: "See our returns & refunds policy",
      },
);
