/**
 * Money formatting and the store market this build serves.
 *
 * The same code runs two stores: the Indian one (rupees) and the
 * international one (US dollars). `NEXT_PUBLIC_STORE_CURRENCY` picks the store
 * at build time and must match the API's `STORE_CURRENCY`; the API sends
 * prices already in that currency, so the frontend only formats them.
 *
 * Every amount shown to a customer or admin goes through {@link formatMoney}.
 */

const CURRENCIES = Object.freeze({
  INR: { code: "INR", locale: "en-IN", symbol: "₹" },
  USD: { code: "USD", locale: "en-US", symbol: "$" },
});

/** Currency code of this store: "INR" or "USD". */
export const STORE_CURRENCY =
  String(process.env.NEXT_PUBLIC_STORE_CURRENCY || "INR").toUpperCase() === "USD" ? "USD" : "INR";

/**
 * Currency the catalogue is kept in. Product prices, coupon amounts and stock
 * value are stored in rupees in both stores (products may carry a USD price
 * as well), so the admin portal always labels them in rupees.
 */
export const CATALOGUE_CURRENCY = "INR";

/** Whether this build is the international (USD) store. */
export const IS_INTERNATIONAL_STORE = STORE_CURRENCY === "USD";

/** Symbol of this store's currency, e.g. "₹". */
export const CURRENCY_SYMBOL = CURRENCIES[STORE_CURRENCY].symbol;

const formatters = new Map();

function formatterFor(currency, fractionDigits) {
  const { code, locale } = CURRENCIES[currency] || CURRENCIES[STORE_CURRENCY];
  const key = `${code}:${fractionDigits}`;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: code,
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }),
    );
  }
  return formatters.get(key);
}

/**
 * Format an amount as money, e.g. `₹1,139.00` or `$12.50`.
 * @param {number|string|null|undefined} amount Missing or invalid amounts format as 0.
 * @param {object} [options]
 * @param {string} [options.currency] Currency the amount is in; defaults to
 *   this store's. Pass an order's or payment's own `currency` when showing
 *   records that may come from the other store.
 * @param {number} [options.fractionDigits=2] Decimal places.
 * @returns {string}
 */
export function formatMoney(amount, { currency, fractionDigits = 2 } = {}) {
  const value = Number(amount);
  return formatterFor(String(currency || STORE_CURRENCY).toUpperCase(), fractionDigits).format(
    Number.isFinite(value) ? value : 0,
  );
}
