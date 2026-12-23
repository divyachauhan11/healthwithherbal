/**
 * The shopping bag saved on a customer's account, so it follows them to any
 * browser or device they sign in on.
 */
const Cart = require("../models/Cart");
const CartItem = require("../models/CartItem");
const Product = require("../models/Product");

/** Most product lines and units per line kept in a saved bag. */
const MAX_CART_LINES = 50;
const MAX_CART_QUANTITY = 20;

/** The customer's cart record. The oldest one wins if two were ever created. */
const findAccountCart = (userId) =>
  Cart.findOne({ userId }).sort({ createdAt: 1, _id: 1 }).select("_id");

/**
 * @param {import("mongoose").Types.ObjectId|string} userId
 * @returns {Promise<Array<{id: number, quantity: number}>>} Saved lines of
 *   products that are still on sale, in the order they were added.
 */
async function readAccountCart(userId) {
  const cart = await findAccountCart(userId).lean();
  if (!cart) return [];
  const lines = await CartItem.find({ cartId: cart._id })
    .sort({ createdAt: 1, _id: 1 })
    .populate({ path: "productId", select: "legacyId active" })
    .lean();
  return lines
    .filter((line) => line.productId?.active && line.productId.legacyId != null)
    .map((line) => ({ id: line.productId.legacyId, quantity: line.quantity }));
}

/**
 * Normalise the lines a browser sent: numeric product ids, one line per
 * product, whole quantities within the limits.
 * @param {unknown} items
 * @returns {Array<{id: number, quantity: number}>}
 */
function cleanCartLines(items) {
  const quantities = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const id = Number(item?.id ?? item?.productId);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const quantity = Math.max(1, Math.floor(Number(item?.quantity)) || 1);
    quantities.set(id, Math.min(MAX_CART_QUANTITY, (quantities.get(id) || 0) + quantity));
    if (quantities.size >= MAX_CART_LINES) break;
  }
  return [...quantities].map(([id, quantity]) => ({ id, quantity }));
}

/**
 * Replace the customer's saved bag with the given lines.
 * @param {import("mongoose").Types.ObjectId|string} userId
 * @param {unknown} items Lines as `{id, quantity}` (id = the product's store number).
 * @returns {Promise<Array<{id: number, quantity: number}>>} The lines saved.
 */
async function replaceAccountCart(userId, items) {
  const lines = cleanCartLines(items);
  const products = lines.length
    ? await Product.find({ legacyId: { $in: lines.map((line) => line.id) }, active: true })
        .select("_id legacyId price")
        .lean()
    : [];
  const productsByLegacyId = new Map(products.map((product) => [product.legacyId, product]));
  const saved = lines.filter((line) => productsByLegacyId.has(line.id));

  let cart = await findAccountCart(userId);
  if (!cart) {
    if (!saved.length) return [];
    cart = await Cart.create({ userId });
  }

  await CartItem.deleteMany({ cartId: cart._id });
  if (saved.length) {
    // Stagger `createdAt` so the bag is read back in the same order.
    const now = Date.now();
    await CartItem.insertMany(
      saved.map((line, index) => {
        const product = productsByLegacyId.get(line.id);
        return {
          cartId: cart._id,
          productId: product._id,
          quantity: line.quantity,
          priceSnapshot: product.price,
          createdAt: new Date(now + index),
          updatedAt: new Date(now + index),
        };
      }),
      { timestamps: false },
    );
  }
  return saved;
}

/**
 * Empty the customer's saved bag (after a paid order).
 * @param {import("mongoose").Types.ObjectId|string|null|undefined} userId
 */
async function clearAccountCart(userId) {
  if (!userId) return;
  const carts = await Cart.find({ userId }).select("_id").lean();
  if (carts.length) {
    await CartItem.deleteMany({ cartId: { $in: carts.map((cart) => cart._id) } });
  }
}

module.exports = {
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
  cleanCartLines,
  readAccountCart,
  replaceAccountCart,
  clearAccountCart,
};
