/**
 * MongoDB filter shared by the dashboard count and the Low Stock product list.
 * Keep the null defaults aligned with the storefront/admin UI helpers.
 */
function lowStockProductFilter() {
  return {
    active: true,
    $expr: {
      $lte: [
        { $ifNull: ["$stockQty", 0] },
        { $ifNull: ["$lowStockThreshold", 10] },
      ],
    },
  };
}

module.exports = lowStockProductFilter;
