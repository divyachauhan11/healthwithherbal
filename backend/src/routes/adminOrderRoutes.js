const inventoryService = require("../services/inventoryService");
const { ORDER_STATUSES, PAYMENT_STATUSES } = require("../constants/statuses");
const { planOrderStatusChange } = require("../utils/orderStatusChange");
const { planShipmentUpdate } = require("../utils/orderShipment");
const { validate } = require("../middleware/validate");
const { validateObjectId } = require("../middleware/validateObjectId");

/** Payments that were collected: the order they belong to is a real sale. */
const SETTLED_PAYMENT_STATUSES = [PAYMENT_STATUSES[2], PAYMENT_STATUSES[4]];

function registerAdminOrderRoutes({
  router,
  asyncHandler,
  Order,
  Payment,
  OrderItem,
  Product,
  InventoryLog,
  orderStatusSchema,
  orderShipmentSchema,
  invalid,
}) {
  router.get(
    "/orders",
    asyncHandler(async (_req, res) => {
      const items = await Order.find().sort({ createdAt: -1 }).limit(500).lean();
      const payments = await Payment.find({ orderId: { $in: items.map((order) => order._id) } })
        .select("orderId status gateway gatewayTxnId paymentMode")
        .lean();
      // An order can have a failed attempt next to the payment that settled it.
      const paymentByOrder = new Map();
      for (const payment of payments) {
        const key = String(payment.orderId);
        if (!paymentByOrder.has(key) || SETTLED_PAYMENT_STATUSES.includes(payment.status)) {
          paymentByOrder.set(key, payment);
        }
      }
      res.json({
        items: items
          .map((order) => ({
            ...order,
            paymentStatus: paymentByOrder.get(String(order._id))?.status || "pending",
            paymentGateway: paymentByOrder.get(String(order._id))?.gateway || "",
            gatewayTxnId: paymentByOrder.get(String(order._id))?.gatewayTxnId || "",
            paymentMode: order.paymentMode || paymentByOrder.get(String(order._id))?.paymentMode || "",
          }))
          .filter((order) => SETTLED_PAYMENT_STATUSES.includes(order.paymentStatus)),
      });
    }),
  );
  router.patch(
    "/orders/:id",
    validateObjectId("id", { message: "Invalid order ID." }),
    validate(orderStatusSchema, { onInvalid: invalid }),
    asyncHandler(async (req, res) => {
      const existingOrder = await Order.findById(req.params.id);
      if (!existingOrder) return res.status(404).json({ error: "Order not found." });

      const newStatus = req.validatedBody.status;
      const oldStatus = existingOrder.status;
      if (newStatus === oldStatus) return res.json({ item: existingOrder });

      const payments = await Payment.find({ orderId: existingOrder._id }).sort({ createdAt: -1 });
      const payment = payments.find((entry) => SETTLED_PAYMENT_STATUSES.includes(entry.status)) || payments[0] || null;
      // Orders cancelled before `stockRestoredAt` existed had their stock restored too.
      const stockRestored = Boolean(existingOrder.stockRestoredAt) || oldStatus === ORDER_STATUSES[4];
      const plan = planOrderStatusChange({
        oldStatus,
        newStatus,
        paymentStatus: payment?.status || null,
        stockRestored,
      });
      if (plan.error) return res.status(409).json({ error: plan.error });

      if (plan.stock) {
        const orderItems = await OrderItem.find({ orderId: existingOrder._id });
        if (plan.stock === "restore") {
          await inventoryService.restoreCancelledOrderStock({
            Product,
            InventoryLog,
            orderItems,
            order: existingOrder,
            reason: `Order ${existingOrder.orderNumber} ${newStatus} by admin`,
          });
          existingOrder.stockRestoredAt = new Date();
        } else {
          await inventoryService.redeductCancelledOrderStock({
            Product,
            InventoryLog,
            orderItems,
            order: existingOrder,
            newStatus,
          });
          existingOrder.stockRestoredAt = null;
        }
      }

      if (stockRestored && !existingOrder.stockRestoredAt && plan.stock !== "deduct") {
        existingOrder.stockRestoredAt = new Date();
      }
      existingOrder.status = newStatus;
      if (newStatus === ORDER_STATUSES[3] && oldStatus !== ORDER_STATUSES[3]) {
        existingOrder.deliveredAt = new Date();
      }
      await existingOrder.save();

      // Keep the payment record in step with the order (see the Payments page).
      if (payment && plan.paymentStatus) {
        payment.status = plan.paymentStatus;
        payment.refundedAt = plan.paymentStatus === PAYMENT_STATUSES[4] ? new Date() : null;
        await payment.save();
      }
      return res.json({
        item: { ...existingOrder.toObject(), paymentStatus: payment?.status || "pending" },
      });

    }),
  );

  // Courier name and tracking number of an order, shown to its customer.
  // Sending both empty removes them. The order status is not changed here.
  router.patch(
    "/orders/:id/shipment",
    validateObjectId("id", { message: "Invalid order ID." }),
    validate(orderShipmentSchema, { onInvalid: invalid }),
    asyncHandler(async (req, res) => {
      const order = await Order.findById(req.params.id);
      if (!order) return res.status(404).json({ error: "Order not found." });

      const plan = planShipmentUpdate({ status: order.status, ...req.validatedBody });
      if (plan.error) {
        return res.status(plan.conflict ? 409 : 400).json({
          error: plan.error,
          ...(plan.field ? { details: { [plan.field]: [plan.error] } } : {}),
        });
      }

      order.courierName = plan.courierName;
      order.trackingId = plan.trackingId;
      await order.save();
      return res.json({ item: order.toObject() });
    }),
  );
}

module.exports = registerAdminOrderRoutes;
