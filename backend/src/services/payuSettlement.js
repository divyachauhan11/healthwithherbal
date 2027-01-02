/**
 * Settling PayU payments: turning a payment PayU confirms into a paid order,
 * and re-checking payments that are still pending.
 *
 * PayU reports a result by sending the shopper's browser back (and, when one
 * is set up in the PayU dashboard, by a webhook). Either can be lost: the
 * shopper closes the tab, the return address is unreachable, or the bank
 * confirms a UPI / net-banking payment after the shopper has already been
 * sent back. So a payment that stays pending is asked about again, directly
 * at PayU, until it is paid or too old to matter.
 */
const Product = require("../models/Product");
const Order = require("../models/Order");
const OrderItem = require("../models/OrderItem");
const Payment = require("../models/Payment");
const InventoryLog = require("../models/InventoryLog");
const config = require("../config");
const inventoryService = require("./inventoryService");
const payuService = require("./payuService");
const { invalidateStoreInit } = require("./storeInitService");
const { clearAccountCart } = require("./accountCartService");
const { sendOrderConfirmationOnce } = require("./orderEmailService");
const { PAYMENT_STATUSES } = require("../constants/statuses");

const MINUTE_MS = 60 * 1000;
/** A pending payment is asked about for this long after checkout. */
const PENDING_CHECK_WINDOW_MS = 7 * 24 * 60 * MINUTE_MS;
/** Age at which a pending payment is first asked about without a shopper waiting. */
const FIRST_CHECK_AFTER_MS = 2 * MINUTE_MS;
/**
 * Minutes until the next check, by number of checks already made. Most
 * pending payments are abandoned checkouts, so the checks thin out quickly.
 */
const CHECK_DELAYS_MINUTES = [3, 5, 10, 20, 40, 80, 160];
/** Pause between checks once {@link CHECK_DELAYS_MINUTES} is used up. */
const LATE_CHECK_DELAY_MS = 6 * 60 * MINUTE_MS;
/** Least time between two PayU lookups for one payment while its shopper is waiting. */
const WATCHED_CHECK_GAP_MS = 5000;
/** How often the API looks for payments due a check. */
const SWEEP_INTERVAL_MS = MINUTE_MS;
/** Most payments asked about in one sweep. */
const SWEEP_BATCH_SIZE = 20;

/**
 * Email the customer their order confirmation in the background: the shopper
 * is waiting to be sent back to the store, and a mail problem must never
 * fail a paid order.
 * @param {object} order Paid order.
 */
function queueOrderConfirmationEmail(order) {
  sendOrderConfirmationOnce(order).catch((error) =>
    console.error(`Order confirmation email for ${order.orderNumber} was not sent:`, error.message),
  );
}

async function createOrderForPaidPayment(payment, existingOrder) {
  if (!existingOrder && !payment.checkoutData) {
    const error = new Error("Paid checkout data is missing.");
    error.status = 500;
    throw error;
  }

  let order =
    existingOrder ||
    (await Order.findOne({ orderNumber: payment.checkoutOrderNumber }));
  if (!order) {
    try {
      order = await Order.create({
        ...payment.checkoutData,
        paymentMode: payment.paymentMode || "",
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      order = await Order.findOne({ orderNumber: payment.checkoutOrderNumber });
      if (!order) throw error;
    }
  }

  if (payment.paymentMode && order.paymentMode !== payment.paymentMode) {
    order.paymentMode = payment.paymentMode;
    await order.save();
  }

  await Payment.updateOne(
    { _id: payment._id },
    { $set: { orderId: order._id } },
  );

  // PayU reports a payment twice, almost at once (browser return and
  // webhook). Only the request that claims the order here fulfils it, so the
  // order lines are written and the stock is deducted exactly once.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, fulfilledAt: null },
    { $set: { fulfilledAt: new Date() } },
  )
    .select("_id")
    .lean();
  if (!claimed) {
    // Already fulfilled (or being fulfilled) by PayU's other notification.
    // The email is tried again here in case that one could not send it.
    queueOrderConfirmationEmail(order);
    return order;
  }

  try {
    // Orders created before `fulfilledAt` existed may already have these.
    const hasItems = await OrderItem.exists({ orderId: order._id });
    if (!hasItems) {
      await OrderItem.insertMany(
        order.items.map((item) => ({
          orderId: order._id,
          productId: item.product,
          titleSnapshot: item.title,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
        })),
      );
    }

    const existingSaleLog = await InventoryLog.exists({
      orderId: order._id,
      type: "sale",
    });
    if (!existingSaleLog) {
      await Promise.all(
        order.items.map((item) =>
          inventoryService.deductStockForPaidOrder({
            Product,
            InventoryLog,
            item,
            order,
          }),
        ),
      );
      // Stock changed: let the storefront see it without waiting for the cache.
      invalidateStoreInit();
    }
  } catch (error) {
    // Release the claim so PayU's next notification can finish the job.
    await Order.updateOne({ _id: order._id }, { $set: { fulfilledAt: null } }).catch(() => {});
    throw error;
  }
  // The bag saved on the customer's account has been bought: empty it so it
  // does not come back on their other devices. Never fail a paid order on it.
  await clearAccountCart(order.userId).catch((error) =>
    console.error("Could not empty the account cart after payment:", error.message),
  );
  queueOrderConfirmationEmail(order);
  return order;
}

/**
 * Record that PayU confirmed a payment and create its order. Safe to call
 * for the same payment more than once, and from PayU's return, its webhook
 * and a re-check at the same time: the order is fulfilled once.
 * @param {object} payment Payment document.
 * @param {object|null} order Its order, when one exists already.
 * @param {{gatewayTxnId?: string, paymentMode?: string}} details From PayU.
 * @returns {Promise<object|null>} The paid order; null when the payment was
 *   settled differently in the meantime (for example recorded as failed).
 */
async function markPaymentPaid(payment, order, { gatewayTxnId, paymentMode = "" } = {}) {
  const paymentUpdate = await Payment.updateOne(
    { _id: payment._id, status: PAYMENT_STATUSES[0] },
    {
      $set: {
        status: PAYMENT_STATUSES[2],
        gatewayTxnId,
        paymentMode,
        paidAt: new Date(),
      },
    },
  );
  if (paymentUpdate.modifiedCount > 0) {
    payment.paymentMode = paymentMode;
    return createOrderForPaidPayment(payment, order);
  }
  const latestPayment = await Payment.findById(payment._id);
  if (latestPayment?.status === PAYMENT_STATUSES[2]) {
    return createOrderForPaidPayment(latestPayment, order);
  }
  return order || null;
}

/**
 * @param {number} checksMade Checks already made for the payment.
 * @returns {number} Milliseconds until it is due another one.
 */
function nextCheckDelayMs(checksMade) {
  const minutes = CHECK_DELAYS_MINUTES[Math.max(0, Math.floor(Number(checksMade) || 0))];
  return minutes ? minutes * MINUTE_MS : LATE_CHECK_DELAY_MS;
}

/**
 * Filter for the pending PayU payments due a check at `now`.
 * @param {Date} now
 * @returns {object} Mongo filter.
 */
function duePaymentsFilter(now) {
  const time = now.getTime();
  return {
    gateway: "payu",
    status: PAYMENT_STATUSES[0],
    checkoutOrderNumber: { $type: "string", $ne: "" },
    createdAt: { $gte: new Date(time - PENDING_CHECK_WINDOW_MS), $lte: new Date(time - FIRST_CHECK_AFTER_MS) },
    $or: [{ nextCheckAt: null }, { nextCheckAt: { $lte: now } }],
  };
}

/**
 * What a PayU lookup means for a pending payment. Only a confirmed payment of
 * the right amount settles it here: a failure is left to PayU's own return,
 * because the shopper may still be retrying on PayU's page.
 * @param {object|null} details PayU transaction details, null when PayU has none.
 * @param {number} amount Amount the payment was created for.
 * @returns {"paid"|"pending"|"mismatch"}
 */
function lookupOutcome(details, amount) {
  if (!details || String(details.status || "").toLowerCase() !== "success") return "pending";
  const paidAmount = Number(details.amt ?? details.transaction_amount);
  return paidAmount === Number(amount) ? "paid" : "mismatch";
}

/**
 * Ask PayU about one pending payment and, when PayU has the money, create
 * the order. Concurrent callers are safe: only the one that claims the check
 * asks PayU.
 * @param {object} payment Pending payment (document or lean object).
 * @param {{scheduled?: boolean}} [options] `scheduled` checks count towards
 *   the thinning-out schedule; a check made because the shopper is waiting does not.
 * @returns {Promise<object|null>} The paid order, or null when still unpaid.
 */
async function checkPendingPayment(payment, { scheduled = true } = {}) {
  const now = new Date();
  const update = { lastCheckedAt: now };
  if (scheduled) {
    update.checkCount = (payment.checkCount || 0) + 1;
    update.nextCheckAt = new Date(now.getTime() + nextCheckDelayMs(payment.checkCount || 0));
  }
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: PAYMENT_STATUSES[0], lastCheckedAt: payment.lastCheckedAt || null },
    { $set: update },
    { new: true },
  );
  if (!claimed) return null;

  const details = await payuService.lookupTransaction(claimed.checkoutOrderNumber, config);
  const outcome = lookupOutcome(details, claimed.amount);
  if (outcome === "mismatch") {
    console.error(
      `PayU reports payment ${claimed.checkoutOrderNumber} as paid with a different amount; it was left pending.`,
    );
  }
  if (outcome !== "paid") return null;

  const order = await markPaymentPaid(claimed, null, {
    gatewayTxnId: details.mihpayid,
    paymentMode: details.mode || "",
  });
  if (order) console.log(`Payment ${claimed.checkoutOrderNumber} was confirmed by a re-check with PayU.`);
  return order;
}

/**
 * Re-check the payment behind an order number right now, for a shopper
 * waiting on the confirmation page. Does nothing when there is no pending
 * PayU payment for it or it was asked about a moment ago.
 * @param {string} orderNumber
 * @returns {Promise<object|null>} The paid order when this check confirmed it.
 */
async function recheckOrderPayment(orderNumber) {
  if (!orderNumber || !payuService.isPayuConfigured(config)) return null;
  const now = Date.now();
  const payment = await Payment.findOne({
    checkoutOrderNumber: String(orderNumber),
    gateway: "payu",
    status: PAYMENT_STATUSES[0],
    createdAt: { $gte: new Date(now - PENDING_CHECK_WINDOW_MS) },
  });
  if (!payment) return null;
  if (payment.lastCheckedAt && now - payment.lastCheckedAt.getTime() < WATCHED_CHECK_GAP_MS) return null;
  return checkPendingPayment(payment, { scheduled: false });
}

let sweepRunning = false;

/**
 * Ask PayU about every pending payment that is due a check, and finish the
 * order of any payment recorded as paid whose order could not be created at
 * the time. One payment's problem never stops the others.
 * @returns {Promise<number>} Orders confirmed or completed by this run.
 */
async function checkPendingPayments() {
  if (sweepRunning || !payuService.isPayuConfigured(config)) return 0;
  sweepRunning = true;
  let settled = 0;
  try {
    const now = new Date();
    const due = await Payment.find(duePaymentsFilter(now)).sort({ createdAt: 1 }).limit(SWEEP_BATCH_SIZE);
    for (const payment of due) {
      try {
        if (await checkPendingPayment(payment)) settled += 1;
      } catch (error) {
        console.error(`Pending payment ${payment.checkoutOrderNumber} could not be re-checked:`, error.message);
      }
    }

    const paidWithoutOrder = await Payment.find({
      gateway: "payu",
      status: PAYMENT_STATUSES[2],
      orderId: null,
      checkoutData: { $ne: null },
      createdAt: { $gte: new Date(now.getTime() - PENDING_CHECK_WINDOW_MS) },
    }).limit(SWEEP_BATCH_SIZE);
    for (const payment of paidWithoutOrder) {
      try {
        await createOrderForPaidPayment(payment, null);
        settled += 1;
      } catch (error) {
        console.error(`The order for paid payment ${payment.checkoutOrderNumber} could not be created:`, error.message);
      }
    }
  } finally {
    sweepRunning = false;
  }
  return settled;
}

/**
 * Keep re-checking pending payments while the API runs, starting now.
 * @returns {NodeJS.Timeout|null} The timer (does not keep the process alive), null when PayU is off.
 */
function startPendingPaymentChecks() {
  if (!payuService.isPayuConfigured(config)) return null;
  const run = () =>
    checkPendingPayments().catch((error) => console.error("Pending payments could not be re-checked:", error.message));
  run();
  const timer = setInterval(run, SWEEP_INTERVAL_MS);
  timer.unref();
  return timer;
}

module.exports = {
  checkPendingPayment,
  checkPendingPayments,
  createOrderForPaidPayment,
  duePaymentsFilter,
  lookupOutcome,
  markPaymentPaid,
  nextCheckDelayMs,
  recheckOrderPayment,
  startPendingPaymentChecks,
};
