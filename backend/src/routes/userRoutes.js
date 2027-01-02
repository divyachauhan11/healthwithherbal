const express = require("express");
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Address = require("../models/Address");
const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");
const ReturnExchangeRequest = require("../models/ReturnExchangeRequest");
const { requireUserSession } = require("../middleware/userSession");
const { validateObjectId } = require("../middleware/validateObjectId");
const { normalizePhone } = require("../utils/string");
const { ownOrdersFilter, ownAddressesFilter } = require("../utils/ownership");
const asyncHandler = require("../middleware/asyncHandler");
const { readAccountCart, replaceAccountCart } = require("../services/accountCartService");

const router = express.Router();

/** Most recent orders returned by the account's order history. */
const MAX_ORDERS_LISTED = 200;
/** Saved addresses one customer may keep. */
const MAX_ADDRESSES_PER_CUSTOMER = 20;

function validateAddressInput({ fullName, phone, line1, line2, city, state, postalCode, country, tag } = {}) {
  const namePattern = /^(?=.*\p{L})[\p{L}\p{M} .'’-]+$/u;
  const placePattern = /^(?=.*\p{L})[\p{L}\p{M} .'’-]+$/u;
  const addressPattern = /^(?=.*[\p{L}\p{N}])[\p{L}\p{M}\p{N} .,#/'’-]+$/u;
  const phonePattern = /^(?:\+?91[ -]?)?[6-9]\d{9}$/;
  const cleanCountry = String(country || "India").trim();
  const cleanPostalCode = String(postalCode || "").trim();
  const postalPattern = cleanCountry === "India"
    ? /^[1-9]\d{5}$/
    : /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/;

  if (!namePattern.test(String(fullName || "").trim()) || String(fullName).trim().length > 100) return "Enter a valid full name using letters (up to 100 characters).";
  if (!phonePattern.test(String(phone || "").trim())) return "Enter a valid 10-digit Indian mobile number, optionally with +91.";
  if (!addressPattern.test(String(line1 || "").trim()) || String(line1).trim().length < 5 || String(line1).trim().length > 200) return "Enter a valid street address using letters or numbers (5–200 characters).";
  if (line2 && (!addressPattern.test(String(line2).trim()) || String(line2).trim().length > 200)) return "Enter a valid address line 2 using letters or numbers (up to 200 characters).";
  if (!placePattern.test(String(city || "").trim()) || String(city).trim().length > 80) return "Enter a valid city using letters (up to 80 characters).";
  if (!placePattern.test(String(state || "").trim()) || String(state).trim().length > 80) return "Select the state for this address.";
  if (!postalPattern.test(cleanPostalCode)) return cleanCountry === "India"
    ? "Enter a valid 6-digit Indian PIN code."
    : "Enter a valid postal code for the selected country.";
  if (cleanCountry !== "India") return "We currently deliver within India only.";
  if (tag && !["Home", "Work", "Other"].includes(String(tag).trim())) return "Select a valid address type.";
  return "";
}

async function findWishlistProduct(rawId) {
  const value = String(rawId ?? "").trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    return Product.findOne({ legacyId: Number(value) }).select("_id");
  }
  if (!mongoose.isValidObjectId(value)) return null;
  return Product.findById(value).select("_id");
}

// The shopping bag saved on the account: it follows the customer to every
// browser and device they sign in on.
router.get("/cart", requireUserSession, asyncHandler(async (req, res) => {
  res.json({ items: await readAccountCart(req.user._id) });
}));

router.put("/cart", requireUserSession, asyncHandler(async (req, res) => {
  if (!Array.isArray(req.body?.items)) {
    return res.status(400).json({ error: "Send the bag as a list of items." });
  }
  res.json({ items: await replaceAccountCart(req.user._id, req.body.items) });
}));

router.get("/wishlist", requireUserSession, async (req, res) => {
  try {
    const items = await Wishlist.find({ userId: req.user._id }).populate("productId");
    res.json({ items: items.map((item) => item.productId?.legacyId).filter((id) => id != null) });
  } catch (error) {
    console.error("Error fetching wishlist:", error);
    res.status(500).json({ error: "Could not fetch your wishlist." });
  }
});

router.post("/wishlist", requireUserSession, async (req, res) => {
  try {
    const productId = req.body?.productId;
    const product = await findWishlistProduct(productId);
    if (!product) return res.status(404).json({ error: "Product not found." });
    await Wishlist.updateOne(
      { userId: req.user._id, productId: product._id },
      { $setOnInsert: { userId: req.user._id, productId: product._id } },
      { upsert: true },
    );
    res.status(201).json({ success: true });
  } catch (error) {
    if (error.code === 11000) return res.json({ success: true });
    console.error("Error saving wishlist item:", error);
    res.status(500).json({ error: "Could not save this wishlist item." });
  }
});

router.delete("/wishlist/:productId", requireUserSession, async (req, res) => {
  try {
    const product = await findWishlistProduct(req.params.productId);
    if (!product) return res.status(404).json({ error: "Product not found." });
    await Wishlist.deleteOne({ userId: req.user._id, productId: product._id });
    res.json({ success: true });
  } catch (error) {
    console.error("Error removing wishlist item:", error);
    res.status(500).json({ error: "Could not remove this wishlist item." });
  }
});

// Every route below acts on the signed-in customer's own records. The owner
// always comes from the session (`req.user`); ids, emails or phone numbers in
// the request are never used to pick whose data is read or changed.

// -----------------------------------------------------------------------------
// GET /api/user/orders
// Returns the signed-in customer's orders
// -----------------------------------------------------------------------------
router.get("/orders", requireUserSession, async (req, res) => {
  try {
    const orders = await Order.find(ownOrdersFilter(req.user))
      .sort({ createdAt: -1 })
      .limit(MAX_ORDERS_LISTED)
      .lean();
    const returnRequests = orders.length
      ? await ReturnExchangeRequest.find({ orderId: { $in: orders.map((order) => order._id) } })
        .select("orderId type itemIndex status item quantity createdAt")
        .sort({ createdAt: -1 })
        .lean()
      : [];
    const requestsByOrderId = new Map();
    for (const request of returnRequests) {
      const orderId = String(request.orderId);
      requestsByOrderId.set(orderId, [...(requestsByOrderId.get(orderId) || []), request]);
    }

    return res.json({
      success: true,
      count: orders.length,
      orders: orders.map((order) => ({
        ...order,
        returnExchangeRequests: requestsByOrderId.get(String(order._id)) || [],
      })),
    });
  } catch (error) {
    console.error("Error fetching user orders:", error);
    return res.status(500).json({ error: "Could not fetch user orders." });
  }
});

// -----------------------------------------------------------------------------
// GET /api/user/addresses
// Returns the signed-in customer's saved addresses
// -----------------------------------------------------------------------------
router.get("/addresses", requireUserSession, async (req, res) => {
  try {
    const addresses = await Address.find(ownAddressesFilter(req.user))
      .sort({ isDefault: -1, createdAt: -1 })
      .limit(MAX_ADDRESSES_PER_CUSTOMER)
      .lean();

    return res.json({
      success: true,
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    console.error("Error fetching addresses:", error);
    return res.status(500).json({ error: "Could not fetch saved addresses." });
  }
});

/**
 * Address fields a customer may set, cleaned. Ownership fields are not part
 * of it: they come from the session.
 * @param {object} body Request body that passed `validateAddressInput`.
 * @returns {object}
 */
function addressFieldsFrom(body) {
  const text = (value, fallback = "") => String(value || fallback).trim();
  return {
    fullName: text(body.fullName),
    phone: text(body.phone),
    line1: text(body.line1),
    line2: text(body.line2),
    city: text(body.city),
    state: text(body.state),
    postalCode: text(body.postalCode),
    country: text(body.country, "India"),
    tag: text(body.tag, "Home").slice(0, 40),
  };
}

/** Ownership fields stored on an address, taken from the session. */
function addressOwnerFields(user) {
  const phone = normalizePhone(user.phone);
  return {
    userId: user._id,
    userEmail: String(user.email || "").trim().toLowerCase(),
    userPhone: phone ? `+91${phone}` : "",
  };
}

function findAddressInputError(body = {}) {
  const { fullName, line1, city, postalCode } = body;
  if (!fullName || !line1 || !city || !postalCode) {
    return "Full name, address line 1, city, and postal code are required.";
  }
  return validateAddressInput(body);
}

// -----------------------------------------------------------------------------
// POST /api/user/addresses
// Save a new address for the signed-in customer
// -----------------------------------------------------------------------------
router.post("/addresses", requireUserSession, async (req, res) => {
  try {
    const inputError = findAddressInputError(req.body);
    if (inputError) return res.status(400).json({ error: inputError });

    const owned = ownAddressesFilter(req.user);
    if ((await Address.countDocuments(owned)) >= MAX_ADDRESSES_PER_CUSTOMER) {
      return res.status(400).json({
        error: `You can save up to ${MAX_ADDRESSES_PER_CUSTOMER} addresses. Remove one to add another.`,
      });
    }

    const isDefault = Boolean(req.body.isDefault);
    // A new default replaces the previous one among this customer's addresses.
    if (isDefault) await Address.updateMany(owned, { $set: { isDefault: false } });

    const newAddress = await Address.create({
      ...addressFieldsFrom(req.body),
      ...addressOwnerFields(req.user),
      isDefault,
    });

    return res.status(201).json({
      success: true,
      message: "Address saved successfully.",
      address: newAddress,
    });
  } catch (error) {
    console.error("Error saving address:", error);
    return res.status(500).json({ error: "Could not save address to database." });
  }
});

// PUT /api/user/addresses/:id
// Update one of the signed-in customer's saved addresses.
router.put(
  "/addresses/:id",
  requireUserSession,
  validateObjectId("id", { message: "Invalid address ID." }),
  async (req, res) => {
    try {
      const inputError = findAddressInputError(req.body);
      if (inputError) return res.status(400).json({ error: inputError });

      const address = await Address.findOneAndUpdate(
        { _id: req.params.id, ...ownAddressesFilter(req.user) },
        { $set: { ...addressFieldsFrom(req.body), ...addressOwnerFields(req.user) } },
        { returnDocument: "after", runValidators: true },
      );

      if (!address) {
        return res.status(404).json({ error: "Saved address not found." });
      }
      return res.json({ success: true, address });
    } catch (error) {
      console.error("Error updating address:", error);
      return res.status(500).json({ error: "Could not update saved address." });
    }
  },
);

// -----------------------------------------------------------------------------
// DELETE /api/user/addresses/:id
// Remove one of the signed-in customer's saved addresses
// -----------------------------------------------------------------------------
router.delete(
  "/addresses/:id",
  requireUserSession,
  validateObjectId("id", { message: "Invalid address ID." }),
  async (req, res) => {
    try {
      const deleted = await Address.findOneAndDelete({
        _id: req.params.id,
        ...ownAddressesFilter(req.user),
      });
      if (!deleted) return res.status(404).json({ error: "Saved address not found." });
      return res.json({ success: true, message: "Address deleted." });
    } catch (error) {
      console.error("Error deleting address:", error);
      return res.status(500).json({ error: "Could not delete address." });
    }
  },
);

module.exports = router;
