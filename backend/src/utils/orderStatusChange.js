const { ORDER_STATUSES, PAYMENT_STATUSES } = require("../constants/statuses");

const [PLACED, PROCESSING, SHIPPED, DELIVERED, CANCELLED, RETURNED, REFUNDED] = ORDER_STATUSES;
const [PAYMENT_PENDING, , PAYMENT_PAID, PAYMENT_FAILED, PAYMENT_REFUNDED] = PAYMENT_STATUSES;
const ACTIVE_STATUSES = [PLACED, PROCESSING, SHIPPED, DELIVERED];
const NOT_DISPATCHED = [PLACED, PROCESSING];

/**
 * Works out what an admin's order status change means for the order's payment
 * record and for stock, so the Payments page always agrees with the order.
 *
 * - "refunded" marks the payment refunded; leaving "refunded" for anything
 *   but "cancelled" marks it paid again.
 * - "cancelled" and "returned" put the units back in stock, as does a refund
 *   of an order that was never dispatched. Moving back to an active status
 *   takes them out again.
 *
 * @param {object} change
 * @param {string} change.oldStatus
 * @param {string} change.newStatus
 * @param {string|null} [change.paymentStatus] Status of the order's payment, if it has one.
 * @param {boolean} [change.stockRestored] Whether the order's units are currently back in stock.
 * @returns {{error: string}|{paymentStatus: string|null, stock: "restore"|"deduct"|null}}
 *   `paymentStatus` is the status to store on the payment (null: leave it).
 */
function planOrderStatusChange({ oldStatus, newStatus, paymentStatus = null, stockRestored = false }) {
  if (paymentStatus === PAYMENT_PENDING) {
    return { error: "Wait for PayU to confirm or fail this transaction before changing the order." };
  }
  if (paymentStatus === PAYMENT_FAILED && newStatus !== CANCELLED) {
    return { error: "The payment for this order failed, so it can only be cancelled." };
  }
  if (paymentStatus === PAYMENT_PAID && newStatus === CANCELLED) {
    return { error: "This order is paid. Choose “refunded” to cancel it and record the refund." };
  }

  let nextPaymentStatus = null;
  if (newStatus === REFUNDED) {
    if (paymentStatus === PAYMENT_PAID) nextPaymentStatus = PAYMENT_REFUNDED;
  } else if (paymentStatus === PAYMENT_REFUNDED && newStatus !== CANCELLED) {
    nextPaymentStatus = PAYMENT_PAID;
  }

  const releasesStock =
    newStatus === CANCELLED ||
    newStatus === RETURNED ||
    (newStatus === REFUNDED && NOT_DISPATCHED.includes(oldStatus));
  let stock = null;
  if (releasesStock && !stockRestored) stock = "restore";
  else if (ACTIVE_STATUSES.includes(newStatus) && stockRestored) stock = "deduct";

  return { paymentStatus: nextPaymentStatus, stock };
}

module.exports = { planOrderStatusChange };
