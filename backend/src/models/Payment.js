const mongoose = require("mongoose");
const config = require("../config");
const { PAYMENT_STATUSES } = require("../constants/statuses");
const schema = new mongoose.Schema({ orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null, index: true }, checkoutOrderNumber: { type: String, index: true }, checkoutData: { type: mongoose.Schema.Types.Mixed, default: null }, gateway: String, gatewayTxnId: String, paymentMode: String, method: { type: String, required: true }, amount: { type: Number, min: 0, required: true }, currency: { type: String, default: config.storeCurrency }, status: { type: String, enum: PAYMENT_STATUSES, default: PAYMENT_STATUSES[0] }, paidAt: Date, lastCheckedAt: { type: Date, default: null }, nextCheckAt: { type: Date, default: null }, checkCount: { type: Number, default: 0 }, refundedAt: { type: Date, default: null } }, { timestamps: true, versionKey: false });
module.exports = mongoose.model("Payment", schema);
