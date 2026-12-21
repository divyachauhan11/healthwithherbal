/**
 * What differs between the Indian store and the international store on the
 * frontend: where orders can be delivered, how a phone number looks, and the
 * shipping fees shown before the API has estimated them.
 *
 * The API enforces the same rules (`backend/src/services/storeMarket.js`);
 * this module only keeps the forms and labels in step with it.
 */
import { IS_INTERNATIONAL_STORE } from "@/lib/money";

const INTERNATIONAL_COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "United Arab Emirates",
];

/** Countries this store delivers to, in the order they are offered. */
export const DESTINATION_COUNTRIES = Object.freeze(
  IS_INTERNATIONAL_STORE ? INTERNATIONAL_COUNTRIES : ["India", ...INTERNATIONAL_COUNTRIES],
);

/** Country preselected in address and shipping forms. */
export const DEFAULT_COUNTRY = DESTINATION_COUNTRIES[0];

/** @returns {boolean} Whether an address in `country` is delivered within India. */
export const isDomesticCountry = (country) => country === "India";

/** Phone number rules of this store (HTML `pattern`, hints and limits). */
export const PHONE_RULES = Object.freeze(
  IS_INTERNATIONAL_STORE
    ? {
        minDigits: 7,
        maxDigits: 15,
        pattern: "\\+?(?:[ ()-]*[0-9]){7,15}[ ()-]*",
        title: "Enter a valid phone number including the country code.",
        placeholder: "Phone number with country code",
        invalidMessage: "Please enter a valid phone number including the country code.",
      }
    : {
        minDigits: 10,
        maxDigits: 10,
        pattern: "(?:\\+?91[ -]?)?[6-9][0-9]{9}",
        title: "Enter a valid 10-digit Indian mobile number, optionally with +91.",
        placeholder: "10-digit mobile number",
        invalidMessage: "Please enter a valid 10-digit mobile number.",
      },
);

/**
 * Digits of a phone number as the customer's account keeps them. In India a
 * country code ("91") or trunk prefix ("0") in front of the ten digits is
 * dropped; elsewhere the full number, country code included, is kept.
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

/** @returns {boolean} Whether normalised digits are a complete phone number here. */
export const isCompletePhone = (digits) =>
  digits.length >= PHONE_RULES.minDigits && digits.length <= PHONE_RULES.maxDigits;

/**
 * A stored phone number for display: "+91 98765 43210"-style in India, the
 * number with a leading "+" elsewhere.
 * @param {string} phone
 * @returns {string} "" when there is no phone number.
 */
export function formatPhoneForDisplay(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  return IS_INTERNATIONAL_STORE ? `+${digits}` : `+91 ${digits.slice(-10)}`;
}

/** Delivery promise shown on the home page and product pages. */
export const DELIVERY_PROMISE = Object.freeze(
  IS_INTERNATIONAL_STORE
    ? { title: "Worldwide delivery", caption: "Express shipping in 7–10 business days" }
    : { title: "Free delivery", caption: "On orders over ₹75" },
);

/* ------------------------------------------------------------------ */
/* Shipping fees                                                       */
/* ------------------------------------------------------------------ */

// Fees shown before the API's `/store/init` answer arrives. The API's
// figures (already in this store's currency) replace them, and the API
// always recalculates the fee when the order is placed.
let shippingFees = { standard: 0, express: IS_INTERNATIONAL_STORE ? 0 : 99, international_express: IS_INTERNATIONAL_STORE ? 0 : 450 };

/**
 * Adopt the shipping fees sent by the API in `/store/init`.
 * @param {{defaultStandardRate?: number, defaultExpressRate?: number, internationalRate?: number}} [config]
 */
export function applyShippingConfig(config) {
  if (!config) return;
  const fee = (value, fallback) => (Number.isFinite(Number(value)) && value !== null && value !== undefined ? Number(value) : fallback);
  shippingFees = {
    standard: fee(config.defaultStandardRate, shippingFees.standard),
    express: fee(config.defaultExpressRate, shippingFees.express),
    international_express: fee(config.internationalRate, shippingFees.international_express),
  };
}

/**
 * @param {"standard"|"express"|"international_express"} method
 * @returns {number} Fee of a shipping method in this store's currency.
 */
export const shippingFeeFor = (method) => shippingFees[method] ?? 0;
