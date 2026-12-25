/**
 * Pure helpers for product display shared by product cards and the product page.
 */

/**
 * Badge labels from a product's comma-separated `badge` field.
 * @param {string} [badge] e.g. "New, Bestseller".
 * @returns {string[]}
 */
export const parseProductBadges = (badge) =>
  (badge || "")
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);

/**
 * Units of a product that can be bought, or `null` when there is no limit:
 * the store does not track its stock (`trackStock: false`) or no quantity is
 * known. Never negative.
 * @param {{stockQty?: number|string|null, trackStock?: boolean}|null|undefined} product
 * @returns {number|null}
 */
export function productStockLimit(product) {
  if (!product || product.trackStock === false) return null;
  if (product.stockQty === undefined || product.stockQty === null) return null;
  const stock = Number(product.stockQty);
  return Number.isFinite(stock) ? Math.max(0, stock) : null;
}

/**
 * Whether a product has a tracked stock quantity of zero.
 * @param {{stockQty?: number|string|null, trackStock?: boolean}} product
 * @returns {boolean}
 */
export const isProductOutOfStock = (product) => productStockLimit(product) === 0;
