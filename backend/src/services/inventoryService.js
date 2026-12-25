/**
 * Whether a product's stock is counted. Products with `trackStock: false` can
 * always be ordered, so their quantity is never checked, deducted or restored.
 * @param {{trackStock?: boolean}|null|undefined} product
 * @returns {boolean}
 */
const isStockTracked = (product) => product?.trackStock !== false;

/**
 * Atomically lowers a tracked product's stock by `quantity`, never below zero.
 * Mongoose 9 only accepts an aggregation-pipeline update when
 * `updatePipeline` is set; without it the update throws.
 * @param {import("mongoose").Model} Product Product model.
 * @param {*} productId Product `_id`.
 * @param {number} quantity Units to deduct.
 * @returns {Promise<{_id: *, stockQty: number}|null>} The product as it was
 *   before the deduction, or null when it no longer exists or its stock is
 *   not tracked.
 */
function deductStock(Product, productId, quantity) {
  return Product.findOneAndUpdate(
    { _id: productId, trackStock: { $ne: false } },
    [
      {
        $set: {
          stockQty: {
            $max: [0, { $subtract: [{ $ifNull: ["$stockQty", 0] }, quantity] }],
          },
        },
      },
    ],
    { updatePipeline: true, returnDocument: "before", projection: { stockQty: 1 } },
  ).lean();
}

/**
 * Restores stock for order items when an admin cancels an order or marks it
 * returned / refunded.
 * @param {object} options Model dependencies and order details.
 * @returns {Promise<void>}
 */
async function restoreCancelledOrderStock({
  Product,
  InventoryLog,
  orderItems,
  order,
  reason = `Order ${order.orderNumber} cancelled by admin`,
}) {
  for (const item of orderItems) {
    if (!item.productId) continue;
    const product = await Product.findById(item.productId).select("stockQty trackStock");
    if (product && isStockTracked(product)) {
      const before = product.stockQty || 0;
      const after = before + item.quantity;
      await Product.updateOne(
        { _id: product._id },
        { $inc: { stockQty: item.quantity } },
      );
      await InventoryLog.create({
        productId: product._id,
        orderId: order._id,
        type: "cancel_return",
        quantityChange: item.quantity,
        stockBefore: before,
        stockAfter: after,
        reason,
      });
    }
  }
}

/**
 * Re-deducts stock when an admin moves an order back to an active status
 * after its units were returned to stock.
 * @param {object} options Model dependencies and order details.
 * @returns {Promise<void>}
 */
async function redeductCancelledOrderStock({
  Product,
  InventoryLog,
  orderItems,
  order,
  newStatus,
}) {
  for (const item of orderItems) {
    if (!item.productId) continue;
    const product = await deductStock(Product, item.productId, item.quantity);
    if (product) {
      const before = product.stockQty || 0;
      const after = Math.max(0, before - item.quantity);
      await InventoryLog.create({
        productId: product._id,
        orderId: order._id,
        type: "sale",
        quantityChange: -item.quantity,
        stockBefore: before,
        stockAfter: after,
        reason: `Order ${order.orderNumber} status changed from ${order.status || "cancelled"} to ${newStatus}`,
      });
    }
  }
}

/**
 * Sets an absolute stock quantity and then records the corresponding log.
 * @param {object} options Update callback, models, and before/after values.
 * @returns {Promise<object>} Updated product document.
 */
async function setAbsoluteStockAndLog({
  updateProduct,
  InventoryLog,
  stockQty,
  before,
  reason,
}) {
  const product = await updateProduct();
  await InventoryLog.create({
    productId: product._id,
    type: stockQty > before.stockQty ? "restock" : "adjustment",
    quantityChange: stockQty - before.stockQty,
    stockBefore: before.stockQty,
    stockAfter: stockQty,
    reason,
  });
  return product;
}

/**
 * Records an inventory log after a product edit changed its stock value.
 * @param {object} options Inventory log model and stock snapshots.
 * @returns {Promise<void>}
 */
async function logEditedProductStockChange({ InventoryLog, before, product }) {
  if (before.stockQty !== product.stockQty) {
    await InventoryLog.create({
      productId: product._id,
      type: product.stockQty > before.stockQty ? "restock" : "adjustment",
      quantityChange: product.stockQty - before.stockQty,
      stockBefore: before.stockQty,
      stockAfter: product.stockQty,
      reason: "Admin inventory update",
    });
  }
}

/**
 * Deducts stock after an order's payment succeeds and records its sale log.
 * @param {object} options Model dependencies and order item details.
 * @returns {Promise<void>}
 */
async function deductStockForPaidOrder({ Product, InventoryLog, item, order }) {
  // Nothing to deduct or record for a product whose stock is not tracked.
  if (await Product.exists({ _id: item.product, trackStock: false })) return;
  const product = await deductStock(Product, item.product, item.quantity);
  const before = product ? product.stockQty ?? 0 : 0;
  const after = Math.max(0, before - item.quantity);

  await InventoryLog.create({
    productId: item.product,
    orderId: order._id,
    type: "sale",
    quantityChange: -item.quantity,
    stockBefore: before,
    stockAfter: after,
    reason: `Payment confirmed for order ${order.orderNumber}`,
  });
}

module.exports = {
  isStockTracked,
  restoreCancelledOrderStock,
  redeductCancelledOrderStock,
  setAbsoluteStockAndLog,
  logEditedProductStockChange,
  deductStockForPaidOrder,
};
