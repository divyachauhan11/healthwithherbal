const config = require("../config");
const { signHmac, verifyHmac } = require("./crypto");

/** How long a receipt lets its holder view the order it was issued for. */
const RECEIPT_LIFETIME_MS = 24 * 60 * 60 * 1000;

const signedValue = (orderNumber, expiresAt) => `order-receipt:${orderNumber}:${expiresAt}`;

/**
 * Issue a short-lived receipt for one order. The storefront gets it in the
 * confirmation URL after payment, so the shopper can see the order they just
 * paid for even when their session is not available in that browser (payment
 * apps often return in a different one).
 * @param {string} orderNumber
 * @returns {string} `<expiresAt>.<signature>`, or "" when signing is not configured.
 */
function createOrderReceipt(orderNumber) {
  if (config.adminSessionSecret.length < 32) return "";
  const expiresAt = Date.now() + RECEIPT_LIFETIME_MS;
  return `${expiresAt}.${signHmac(signedValue(orderNumber, expiresAt), config.adminSessionSecret)}`;
}

/**
 * @param {string} orderNumber Order the caller wants to view.
 * @param {unknown} receipt Value produced by {@link createOrderReceipt}.
 * @returns {boolean} Whether the receipt is genuine, unexpired and for this order.
 */
function isValidOrderReceipt(orderNumber, receipt) {
  if (typeof receipt !== "string" || config.adminSessionSecret.length < 32) return false;
  const [expiresAt, signature] = receipt.split(".");
  if (!/^\d{1,16}$/.test(expiresAt || "") || !signature) return false;
  if (Number(expiresAt) <= Date.now()) return false;
  return verifyHmac(signedValue(orderNumber, expiresAt), signature, config.adminSessionSecret);
}

module.exports = { createOrderReceipt, isValidOrderReceipt };
