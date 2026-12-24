/**
 * Matches products whose stock is counted. Products saved before `trackStock`
 * existed have no value for it and are tracked.
 */
const TRACKED_STOCK = Object.freeze({ $ne: false });

/**
 * MongoDB filter shared by the dashboard count and the Low Stock product list.
 * Products whose stock is not tracked are never low on stock.
 * Keep the null defaults aligned with the storefront/admin UI helpers.
 */
function lowStockProductFilter() {
  return {
    active: true,
    trackStock: TRACKED_STOCK,
    $expr: {
      $lte: [
        { $ifNull: ["$stockQty", 0] },
        { $ifNull: ["$lowStockThreshold", 10] },
      ],
    },
  };
}

module.exports = lowStockProductFilter;
module.exports.TRACKED_STOCK = TRACKED_STOCK;
