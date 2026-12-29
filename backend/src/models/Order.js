const mongoose = require("mongoose");
const { ORDER_STATUSES, PAYMENT_METHODS } = require("../constants/statuses");
const config = require("../config");

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    legacyId: { type: Number, required: true },
    title: { type: String, required: true },
    brand: { type: String, required: true },
    image: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    guestEmail: { type: String, trim: true, lowercase: true, index: true },
    shippingRateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ShippingRate",
      default: null,
    },
    orderNumber: { type: String, required: true, unique: true, index: true },
    shippingAddress: { type: mongoose.Schema.Types.Mixed, default: null },
    billingAddress: { type: mongoose.Schema.Types.Mixed, default: null },
    customer: {
      firstName: { type: String, required: true, trim: true },
      lastName: { type: String, trim: true, default: "" },
      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        index: true,
      },
      phone: { type: String, trim: true, default: "" },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, trim: true, default: "" },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, required: true, trim: true },
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: (items) => items.length > 0,
    },
    subtotal: { type: Number, required: true, min: 0 },
    shipping: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, min: 0, default: 0 },
    // "priority" is the international store's paid option; "express" and
    // "international_express" remain for orders placed before they were retired.
    shippingMethod: {
      type: String,
      enum: ["standard", "express", "international_express", "priority"],
      default: "standard",
    },
    couponCode: { type: String, uppercase: true, trim: true },
    orderNote: { type: String, trim: true, default: "" },
    discount: { type: Number, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: config.storeCurrency, immutable: true },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: "payu",
    },
    paymentMode: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: ORDER_STATUSES[0],
      index: true,
    },
    deliveredAt: { type: Date, default: null },
    // Set once the paid order's lines were recorded and its stock deducted;
    // doubles as the claim that makes that step run only once.
    fulfilledAt: { type: Date, default: null },
    // Set while the order's units are back on the shelf (cancelled, returned
    // or refunded before dispatch), so they are returned to stock only once.
    stockRestoredAt: { type: Date, default: null },
    // Set when the order confirmation email went to the customer; doubles as
    // the claim that makes it go out only once.
    confirmationEmailSentAt: { type: Date, default: null },
    // Shipment details entered by an admin and shown to the customer.
    courierName: { type: String, trim: true, default: "" },
    trackingId: { type: String, trim: true },
  },
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.model("Order", orderSchema);
module.exports = mongoose.model("Order", orderSchema);
