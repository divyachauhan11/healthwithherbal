/**
 * Money formatting in this store's currency (rupees in the Indian store, US
 * dollars in the international store; see `lib/store-market.js`).
 */
import { CURRENCY_SYMBOL, STORE_CURRENCY, STORE_LOCALE } from "@/lib/store-market";

export { CURRENCY_SYMBOL, STORE_CURRENCY };

const LOCALES = Object.freeze({ INR: "en-IN", USD: "en-US" });
const formatters = new Map();

function formatterFor(currency, fractionDigits) {
  const key = `${currency}:${fractionDigits}`;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat(LOCALES[currency] || STORE_LOCALE, {
        style: "currency",
        currency,
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }),
    );
  }
  return formatters.get(key);
}

/**
 * Format an amount as money with digit grouping, e.g. `₹1,139.00` or `$12.99`.
 * @param {number|string|null|undefined} amount Missing or invalid amounts format as 0.
 * @param {object} [options]
 * @param {string} [options.currency] Currency the amount is in; defaults to this store's.
 * @param {number} [options.fractionDigits=2] Decimal places.
 * @returns {string}
 */
export function formatMoney(amount, { currency, fractionDigits = 2 } = {}) {
  const value = Number(amount);
  const code = String(currency || STORE_CURRENCY).toUpperCase();
  try {
    return formatterFor(code, fractionDigits).format(Number.isFinite(value) ? value : 0);
  } catch {
    // An unknown currency code on an old record.
    return `${code} ${(Number.isFinite(value) ? value : 0).toFixed(fractionDigits)}`;
  }
}

/**
 * An amount with the currency symbol and two decimals, without digit
 * grouping, e.g. `₹729.00` or `$7.50`.
 * @param {number|string|null|undefined} amount
 * @returns {string}
 */
export const money = (amount) => `${CURRENCY_SYMBOL}${(Number(amount) || 0).toFixed(2)}`;

/**
 * An amount of an order or coupon as it is stored: whole rupees are shown as
 * they are (`₹150`), dollars always with cents (`$12.50`).
 * @param {number|string|null|undefined} amount
 * @returns {string}
 */
export const plainMoney = (amount) =>
  STORE_CURRENCY === "INR" ? `${CURRENCY_SYMBOL}${amount ?? 0}` : money(amount);

/**
 * An amount with digit grouping, e.g. `₹1,499` or `$25`. Dollar amounts
 * that are not whole show their cents (`$12.50`).
 * @param {number|string|null|undefined} amount
 * @returns {string}
 */
export const groupedMoney = (amount) => {
  const value = Number(amount) || 0;
  const cents = STORE_CURRENCY !== "INR" && !Number.isInteger(value);
  return `${CURRENCY_SYMBOL}${value.toLocaleString(
    STORE_LOCALE,
    cents ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined,
  )}`;
};
