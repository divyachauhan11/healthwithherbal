const crypto = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const Product = require("../models/Product");
const Order = require("../models/Order");
const OrderItem = require("../models/OrderItem");
const Payment = require("../models/Payment");
const InventoryLog = require("../models/InventoryLog");
const StoreSetting = require("../models/StoreSetting");
const Coupon = require("../models/Coupon");
const ReturnExchangeRequest = require("../models/ReturnExchangeRequest");
const { rateLimit } = require("express-rate-limit");
const asyncHandler = require("../middleware/asyncHandler");
const { validate } = require("../middleware/validate");
const multer = require("multer");
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} = require("../services/cloudinary");
const { isCouponExpired } = require("../utils/couponExpiry");
const config = require("../config");
const pricingService = require("../services/pricingService");
const inventoryService = require("../services/inventoryService");
const payuService = require("../services/payuService");
const {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  RETURN_EXCHANGE_TYPES,
  PAYMENT_METHODS,
} = require("../constants/statuses");
const {
  sendBrevoEmail,
  buildReturnExchangeEmailTemplate,
} = require("../services/brevoService");

const router = express.Router();
const orderCreateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const requestPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 4, fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype?.startsWith("image/")) callback(null, true);
    else callback(new Error("Upload JPG, PNG, WebP, or another image file."));
  },
});
const returnEmailLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many return requests were sent. Please try again later.",
  },
});
const returnEmailSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
  email: z.string().trim().email().max(254),
  type: z.enum(RETURN_EXCHANGE_TYPES),
  itemIndex: z.coerce.number().int().min(0).optional(),
  quantity: z.coerce.number().int().min(1).max(20).optional(),
  reason: z.string().trim().max(1000).optional().default(""),
  photoUrls: z
    .array(
      z
        .string()
        .url()
        .max(2048)
        .refine((value) => {
          try {
            return new URL(value).protocol === "https:";
          } catch {
            return false;
          }
        }),
    )
    .max(4)
    .optional()
    .default([]),
});
const createOrderSchema = z.object({
  customer: z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().max(80).optional().default(""),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().optional(),
    street: z.string().trim().min(3).max(180),
    city: z.string().trim().min(1).max(100),
    state: z.string().trim().max(100).optional().default(""),
    postalCode: z.string().trim().min(2).max(20),
    country: z.string().trim().min(2).max(80),
  }),
  phone: z.string().trim().optional(),
  userId: z.string().trim().optional(),
  orderNote: z.string().trim().optional(),
  shippingMethod: z
    .enum(["standard", "express", "international_express"])
    .optional(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(30),
  couponCode: z.string().trim().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

const returnExchangeSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
  email: z.string().trim().email().max(254),
  type: z.enum(RETURN_EXCHANGE_TYPES),
  itemIndex: z.coerce.number().int().min(0),
  quantity: z.coerce.number().int().min(1).max(20),
  reason: z.string().trim().min(5).max(1000),
});

router.post(
  "/return-exchange",
  orderCreateLimit,
  validate(returnExchangeSchema, {
    onInvalid: (res) =>
      res.status(400).json({
        error: "Enter a valid order, email, item, quantity, and reason.",
      }),
  }),
  asyncHandler(async (req, res) => {
    const featureSetting = await StoreSetting.findOne({
      key: "returnExchangeEnabled",
    }).lean();
    if (featureSetting?.value === false)
      return res.status(403).json({
        error:
          "Online return and exchange requests are currently unavailable. Please email our support team.",
      });
    const { orderNumber, email, type, itemIndex, quantity, reason } =
      req.validatedBody;
    const order = await Order.findOne({
      orderNumber: orderNumber.trim(),
      "customer.email": email.trim().toLowerCase(),
    });
    if (!order)
      return res.status(404).json({
        error: "We couldn’t find an order matching that number and email.",
      });
    if (order.status !== ORDER_STATUSES[3])
      return res.status(400).json({
        error: "Return and exchange requests are available after delivery.",
      });
    const item = order.items[itemIndex];
    if (!item || quantity > item.quantity)
      return res
        .status(400)
        .json({ error: "Choose an item and quantity from this order." });
    const alreadyRequested = await ReturnExchangeRequest.findOne({
      orderId: order._id,
      $or: [
        { itemIndex },
        { itemIndex: { $exists: false }, "item.title": item.title },
      ],
    })
      .select("_id")
      .lean();
    if (alreadyRequested)
      return res.status(409).json({
        error:
          "A return or exchange request has already been submitted for this item.",
      });
    let request;
    try {
      request = await ReturnExchangeRequest.create({
        orderId: order._id,
        orderNumber: order.orderNumber,
        customer: {
          name: `${order.customer.firstName} ${order.customer.lastName}`,
          email: order.customer.email,
        },
        type,
        itemIndex,
        item: {
          title: item.title,
          image: item.image,
          unitPrice: item.unitPrice,
        },
        quantity,
        reason,
        photos: Array.isArray(req.body.photoUrls)
          ? req.body.photoUrls
              .filter((url) => {
                try {
                  return (
                    typeof url === "string" &&
                    new URL(url).protocol === "https:"
                  );
                } catch {
                  return false;
                }
              })
              .slice(0, 4)
          : [],
      });
    } catch (error) {
      if (error.code === 11000)
        return res.status(409).json({
          error:
            "A return or exchange request has already been submitted for this item.",
        });
      throw error;
    }
    res.status(201).json({
      success: true,
      requestId: request._id,
      request: {
        _id: request._id,
        type: request.type,
        itemIndex: request.itemIndex,
        item: request.item,
        quantity: request.quantity,
        status: request.status,
        createdAt: request.createdAt,
      },
    });
  }),
);

router.post(
  "/return-exchange/email",
  returnEmailLimit,
  validate(returnEmailSchema, {
    onInvalid: (res) =>
      res
        .status(400)
        .json({ error: "Enter valid order and return request details." }),
  }),
  asyncHandler(async (req, res) => {
    if (
      !config.brevoApiKey ||
      config.brevoApiKey === "your_brevo_api_key_here"
    ) {
      return res.status(503).json({
        error:
          "Direct email sending is not configured. Please contact healthwithherbal.sales@gmail.com.",
      });
    }

    const { orderNumber, email, type, itemIndex, quantity, reason, photoUrls } =
      req.validatedBody;
    const cleanEmail = email.toLowerCase();
    const order = await Order.findOne({
      orderNumber,
      $or: [
        { "customer.email": cleanEmail },
        { guestEmail: cleanEmail },
        { "shippingAddress.email": cleanEmail },
      ],
    }).lean();
    if (!order)
      return res.status(404).json({
        error: "We could not find an order matching that number and email.",
      });
    if (String(order.status || "").toLowerCase() !== ORDER_STATUSES[3]) {
      return res.status(400).json({
        error: "Return and exchange requests are available after delivery.",
      });
    }
    const item = itemIndex == null ? null : order.items?.[itemIndex];
    if (itemIndex != null && (!item || !quantity || quantity > item.quantity)) {
      return res
        .status(400)
        .json({ error: "Choose a product and quantity from this order." });
    }
    const customerName =
      [order.customer?.firstName, order.customer?.lastName]
        .filter(Boolean)
        .join(" ") || "Customer";
    const requestType =
      type === RETURN_EXCHANGE_TYPES[0] ? "Return for refund" : "Exchange";
    const requestedProduct = item
      ? `${item.title} · quantity ${quantity}`
      : "All items / not sure";
    const shipping = order.shippingAddress || order.customer || {};
    const address =
      [
        shipping.street || shipping.line1 || shipping.addressLine1,
        shipping.line2 || shipping.addressLine2,
        shipping.city,
        shipping.state,
        shipping.postalCode,
        shipping.country,
      ]
        .filter(Boolean)
        .join(", ") || "Not provided";
    const textContent = [
      `New ${requestType.toLowerCase()} request`,
      "",
      `Order: ${order.orderNumber}`,
      `Order date: ${order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN") : "Not available"}`,
      `Order status: ${order.status}`,
      `Requested product: ${requestedProduct}`,
      `Customer: ${customerName}`,
      `Email: ${cleanEmail}`,
      `Phone: ${shipping.phone || order.customer?.phone || "Not provided"}`,
      `Delivery address: ${address}`,
      `Order total: ${order.total} ${order.currency || "INR"}`,
      ...(order.couponCode ? [`Coupon applied: ${order.couponCode}`] : []),
      `Reason: ${reason || "Not provided"}`,
      ...(photoUrls.length ? ["", "Photo links:", ...photoUrls] : []),
    ].join("\n");
    const htmlContent = buildReturnExchangeEmailTemplate({
      requestType,
      order,
      requestedProduct,
      customerName,
      email: cleanEmail,
      shipping,
      address,
      reason,
      photoUrls,
    });
    try {
      await sendBrevoEmail({
        toEmail: config.contactEmail,
        toName: "Healthwithherbal India",
        ccEmail: cleanEmail,
        subject: `${requestType} request — Order ${order.orderNumber}`,
        htmlContent,
        textContent,
        replyTo: { email: cleanEmail, name: customerName },
      });
      res.json({
        success: true,
        message: "Your request has been emailed to our care team.",
      });
    } catch (error) {
      console.error("Return and exchange email failed:", error.message);
      res.status(502).json({
        error:
          "We could not send your request right now. Please try again or email healthwithherbal.sales@gmail.com.",
      });
    }
  }),
);

router.post(
  "/return-exchange/photos",
  orderCreateLimit,
  (req, res, next) => {
    requestPhotoUpload.array("photos", 4)(req, res, (error) => {
      if (error)
        return res
          .status(400)
          .json({ error: error.message || "Could not read uploaded photos." });
      next();
    });
  },
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (!files.length)
      return res
        .status(400)
        .json({ error: "Choose at least one photo to upload." });
    if (!isCloudinaryConfigured())
      return res.status(503).json({
        error:
          "Photo uploads are temporarily unavailable. Please try again later.",
      });
    const folder = require("../config").cloudinaryFolder;
    const images = await Promise.all(
      files.map((file) =>
        uploadBufferToCloudinary(file.buffer, {
          folder: `${folder}/return-exchange`,
          public_id: `request-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
        }),
      ),
    );
    res.json({ urls: images.map((image) => image.secure_url) });
  }),
);

router.post(
  "/",
  orderCreateLimit,
  validate(createOrderSchema, {
    onInvalid: (res, parsed) =>
      res.status(400).json({
        error: "Please check the delivery details and order items.",
        details: parsed.error.flatten().fieldErrors,
      }),
  }),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const paymentMethod = data.paymentMethod || "payu";
    if (paymentMethod === "payu" && !payuService.isPayuConfigured(config)) {
      return res.status(503).json({
        error:
          "PayU sandbox credentials and a public HTTPS callback URL are required before online payments can be enabled.",
      });
    }
    const requested = data.items;
    const quantityTotal = requested.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );
    if (quantityTotal > 50)
      return res
        .status(400)
        .json({ error: "An order may contain up to 50 items." });

    const ids = [...new Set(requested.map((item) => item.productId))];
    const products = await Product.find({
      legacyId: { $in: ids },
      active: true,
    }).lean();
    const byId = new Map(
      products.map((product) => [product.legacyId, product]),
    );
    if (ids.some((id) => !byId.has(id)))
      return res
        .status(400)
        .json({ error: "One or more products are unavailable." });

    const requestedByProduct = new Map();
    for (const item of requested) {
      requestedByProduct.set(
        item.productId,
        (requestedByProduct.get(item.productId) || 0) + item.quantity,
      );
    }
    for (const [productId, quantity] of requestedByProduct) {
      const product = byId.get(productId);
      const available = Number(product.stockQty ?? 0);
      if (quantity > available) {
        return res.status(409).json({
          error: `${product.title} has only ${available} available. Please update the quantity and try again.`,
        });
      }
    }

    const items = requested.map(({ productId, quantity }) => {
      const product = byId.get(productId);
      return {
        product: product._id,
        legacyId: product.legacyId,
        title: product.title,
        brand: product.brand,
        image: product.image || product.images?.[0] || "",
        quantity,
        unitPrice: product.price,
        lineTotal: Number((product.price * quantity).toFixed(2)),
      };
    });
    const subtotal = Number(
      items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
    );
    const country = data.customer.country.trim().toLowerCase();
    const isDomestic = country === "india";
    const shippingMethod =
      data.shippingMethod ||
      (isDomestic ? "standard" : "international_express");
    if (
      (isDomestic && shippingMethod === "international_express") ||
      (!isDomestic && shippingMethod !== "international_express")
    ) {
      return res.status(400).json({
        error:
          "Choose a delivery option that matches the shipping destination.",
      });
    }
    let shipping = isDomestic ? (shippingMethod === "express" ? 99 : 0) : 450;
    let discount = 0;
    let couponCode = undefined;
    let reservedCouponId = null;

    if (data.couponCode) {
      const couponRecord = await Coupon.findOne({
        code: data.couponCode.toUpperCase(),
        isActive: true,
      });

      if (couponRecord) {
        const meetsMin = pricingService.meetsMinimumOrderAmount(
          subtotal,
          couponRecord.minOrderAmount,
        );
        const notExpired = !isCouponExpired(couponRecord.expiresAt);
        if (meetsMin && notExpired) {
          const couponAdjustment = pricingService.calculateCouponAdjustment({
            subtotal,
            shipping,
            discountType: couponRecord.discountType,
            discountValue: couponRecord.discountValue,
            maxDiscountAmount: couponRecord.maxDiscountAmount,
          });

          const availabilityFilter = {
            _id: couponRecord._id,
            isActive: true,
            ...(couponRecord.usageLimit == null
              ? {}
              : {
                  $expr: {
                    $lt: [{ $ifNull: ["$usedCount", 0] }, "$usageLimit"],
                  },
                }),
          };
          const reservation = await Coupon.findOneAndUpdate(
            availabilityFilter,
            { $inc: { usedCount: 1 } },
            { new: true },
          );
          if (reservation) {
            couponCode = couponRecord.code;
            discount = couponAdjustment.discount;
            shipping = couponAdjustment.shipping;
            reservedCouponId = couponRecord._id;
          }
        }
      }
    }

    const total = pricingService.calculateOrderTotal({
      subtotal,
      discount,
      shipping,
    });
    const orderNumber = `HWH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const customerPhone =
      req.body.phone || data.phone || data.customer.phone || "";
    const orderUserId =
      req.body.userId && mongoose.isValidObjectId(req.body.userId)
        ? req.body.userId
        : data.userId && mongoose.isValidObjectId(data.userId)
          ? data.userId
          : null;
    const orderNote = req.body.orderNote || data.orderNote || "";

    const checkoutOrder = {
      orderNumber,
      shippingMethod,
      userId: orderUserId,
      guestEmail: data.customer.email,
      customer: { ...data.customer, phone: customerPhone },
      shippingAddress: { ...data.customer, phone: customerPhone },
      billingAddress: { ...data.customer, phone: customerPhone },
      orderNote,
      items,
      subtotal,
      shipping,
      shippingFee: shipping,
      couponCode,
      discount,
      total,
      paymentMethod,
      status: ORDER_STATUSES[0],
    };
    try {
      await Payment.create({
        checkoutOrderNumber: orderNumber,
        checkoutData: checkoutOrder,
        gateway: "payu",
        method: paymentMethod,
        amount: total,
        currency: "INR",
        status: PAYMENT_STATUSES[0],
      });
    } catch (error) {
      if (reservedCouponId) {
        await Coupon.updateOne(
          { _id: reservedCouponId, usedCount: { $gt: 0 } },
          { $inc: { usedCount: -1 } },
        ).catch(() => {});
      }
      throw error;
    }
    const orderResponse = {
      ...checkoutOrder,
      paymentStatus: PAYMENT_STATUSES[0],
      createdAt: new Date(),
    };
    const response = { order: orderResponse };
    if (paymentMethod === "payu") {
      const callbackUrl =
        config.payuCallbackUrl ||
        `${config.webOrigin.split(",")[0].trim().replace(/\/$/, "")}/api/orders/payu/callback`;
      response.payment = payuService.buildPaymentRequest({
        config,
        order: orderResponse,
        callbackUrl,
      });
    }
    res.status(201).json(response);
  }),
);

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

  await Payment.updateOne(
    { _id: payment._id },
    { $set: { orderId: order._id } },
  );

  const existingSaleLog = await InventoryLog.exists({
    orderId: order._id,
    type: "sale",
  });
  if (!existingSaleLog) {
    await Promise.all(
      order.items.map(async (item) => {
        const product = await Product.findById(item.product)
          .select("stockQty")
          .lean();
        return inventoryService.deductStockForPaidOrder({
          Product,
          InventoryLog,
          item,
          product,
          order,
        });
      }),
    );
  }
  return order;
}

async function processPayuCallback(payload) {
  if (!payuService.isPayuConfigured(config) || payload.key !== config.payuKey) {
    const error = new Error("PayU callback credentials are invalid.");
    error.status = 400;
    throw error;
  }
  if (!payuService.verifyResponseHash(payload, config)) {
    const error = new Error("PayU response hash could not be verified.");
    error.status = 400;
    throw error;
  }

  let order = await Order.findOne({ orderNumber: payload.txnid });
  let payment = order
    ? await Payment.findOne({ orderId: order._id, gateway: "payu" })
    : null;
  if (!payment) {
    payment = await Payment.findOne({
      checkoutOrderNumber: payload.txnid,
      gateway: "payu",
    });
  }
  if (!payment) {
    const error = new Error(
      "The PayU transaction does not match an online order.",
    );
    error.status = 404;
    throw error;
  }
  if (!order && payment.orderId) order = await Order.findById(payment.orderId);
  if (
    Number(payload.amount) !== Number(payment.amount) ||
    (order && Number(payload.amount) !== Number(order.total))
  ) {
    const error = new Error(
      "PayU transaction amount does not match the order.",
    );
    error.status = 400;
    throw error;
  }

  const verified = await payuService.verifyTransaction(payload.txnid, config);
  if (
    !verified ||
    Number(verified.amt ?? verified.transaction_amount) !==
      Number(payment.amount)
  ) {
    const error = new Error("PayU could not confirm the transaction amount.");
    error.status = 400;
    throw error;
  }

  if (payment.status === PAYMENT_STATUSES[2]) {
    order = await createOrderForPaidPayment(payment, order);
    return { order, orderNumber: order.orderNumber, result: "success" };
  }

  const status = String(verified.status || "").toLowerCase();
  if (status === "success") {
    if (payment.status === PAYMENT_STATUSES[3]) {
      return {
        order,
        orderNumber: order?.orderNumber || payload.txnid,
        result: "failed",
      };
    }
    const paymentUpdate = await Payment.updateOne(
      { _id: payment._id, status: PAYMENT_STATUSES[0] },
      {
        $set: {
          status: PAYMENT_STATUSES[2],
          gatewayTxnId: verified.mihpayid,
          paymentMode: verified.mode || payload.mode || "",
          paidAt: new Date(),
        },
      },
    );
    // Create the order only after PayU confirms payment.
    if (paymentUpdate.modifiedCount > 0) {
      payment.paymentMode = verified.mode || payload.mode || "";
      order = await createOrderForPaidPayment(payment, order);
    } else {
      const latestPayment = await Payment.findById(payment._id);
      if (latestPayment?.status === PAYMENT_STATUSES[2]) {
        order = await createOrderForPaidPayment(latestPayment, order);
      }
    }
    return {
      order,
      orderNumber: order?.orderNumber || payload.txnid,
      result: "success",
    };
  }

  if (status === "failure") {
    if (payment.status === PAYMENT_STATUSES[2])
      return {
        order,
        orderNumber: order?.orderNumber || payload.txnid,
        result: "success",
      };
    let failureRecorded = payment.status === PAYMENT_STATUSES[3];
    let failureJustRecorded = false;
    if (payment.status === PAYMENT_STATUSES[0]) {
      const failedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: PAYMENT_STATUSES[0] },
        {
          $set: {
            status: PAYMENT_STATUSES[3],
            gatewayTxnId: verified.mihpayid,
          },
        },
        { new: true },
      );
      failureRecorded = Boolean(failedPayment);
      failureJustRecorded = failureRecorded;
    }
    if (failureJustRecorded && !order && payment.checkoutData?.couponCode) {
      await Coupon.updateOne(
        { code: payment.checkoutData.couponCode, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
      );
    } else if (failureRecorded && order) {
      const cancelledOrder = await Order.findOneAndUpdate(
        { _id: order._id, status: ORDER_STATUSES[0] },
        { $set: { status: ORDER_STATUSES[4] } },
        { new: true },
      );
      if (cancelledOrder) {
        // Release stock reserved by older orders at checkout.
        const existingSaleLog = await InventoryLog.exists({
          orderId: order._id,
          type: "sale",
        });
        if (existingSaleLog) {
          await inventoryService.restoreCancelledOrderStock({
            Product,
            InventoryLog,
            orderItems: order.items.map((item) => ({
              ...item.toObject(),
              productId: item.product,
            })),
            order: cancelledOrder,
          });
        }
        if (order.couponCode) {
          await Coupon.updateOne(
            { code: order.couponCode, usedCount: { $gt: 0 } },
            { $inc: { usedCount: -1 } },
          );
        }
      }
    }
    return {
      order,
      orderNumber: order?.orderNumber || payload.txnid,
      result: "failed",
    };
  }

  if (payment.status === PAYMENT_STATUSES[3])
    return {
      order,
      orderNumber: order?.orderNumber || payload.txnid,
      result: "failed",
    };
  return {
    order,
    orderNumber: order?.orderNumber || payload.txnid,
    result: "pending",
  };
}

router.post(
  "/payu/callback",
  asyncHandler(async (req, res) => {
    const { orderNumber, result } = await processPayuCallback(req.body || {});
    const webOrigin = config.webOrigin.split(",")[0].trim().replace(/\/$/, "");
    const destination = `${webOrigin}/order-confirmation?payment=${result}&order=${encodeURIComponent(orderNumber)}`;
    return res.redirect(303, destination);
  }),
);

router.post(
  "/payu/webhook",
  asyncHandler(async (req, res) => {
    const { orderNumber, result } = await processPayuCallback(req.body || {});
    return res
      .status(200)
      .json({ received: true, orderNumber, payment: result });
  }),
);

router.get("/payu/status", (_req, res) => {
  res.json({ available: payuService.isPayuConfigured(config) });
});

// -----------------------------------------------------------------------------
// GET /api/orders/:identifier
// Fetch current status and order details by orderNumber or MongoDB _id
// -----------------------------------------------------------------------------
router.get(
  "/:identifier",
  asyncHandler(async (req, res) => {
    const { identifier } = req.params;
    if (!identifier) {
      return res.status(400).json({ error: "Order identifier is required." });
    }

    const query = mongoose.isValidObjectId(identifier)
      ? { $or: [{ _id: identifier }, { orderNumber: identifier }] }
      : { orderNumber: identifier };

    const order = await Order.findOne(query)
      .populate("items.product", "image images legacyId")
      .lean();
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    const returnExchangeRequests = await ReturnExchangeRequest.find({
      orderId: order._id,
    })
      .select("type itemIndex item quantity status refundStatus createdAt")
      .sort({ createdAt: -1 })
      .lean();
    const payment = await Payment.findOne({ orderId: order._id })
      .select("status paymentMode")
      .lean();

    res.json({
      success: true,
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        deliveredAt: order.deliveredAt,
        currency: order.currency,
        subtotal: order.subtotal,
        shipping: order.shipping,
        shippingFee: order.shippingFee,
        shippingMethod: order.shippingMethod,
        discount: order.discount,
        couponCode: order.couponCode,
        total: order.total,
        orderNote: order.orderNote,
        customer: order.customer,
        shippingAddress: order.shippingAddress,
        billingAddress: order.billingAddress,
        items: order.items,
        returnExchangeRequests,
        paymentMethod: order.paymentMethod,
        paymentMode: order.paymentMode || payment?.paymentMode || "",
        paymentStatus: payment?.status || PAYMENT_STATUSES[0],
        trackingId: order.trackingId,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    });
  }),
);

// -----------------------------------------------------------------------------
// GET /api/orders/:identifier/live
// Real-time Server-Sent Events (SSE) stream for live status updates from admin
// -----------------------------------------------------------------------------
router.get(
  "/:identifier/live",
  asyncHandler(async (req, res) => {
    const { identifier } = req.params;
    if (!identifier) {
      return res.status(400).json({ error: "Order identifier is required." });
    }

    const query = mongoose.isValidObjectId(identifier)
      ? { $or: [{ _id: identifier }, { orderNumber: identifier }] }
      : { orderNumber: identifier };

    const initialOrder = await Order.findOne(query)
      .select("_id orderNumber status updatedAt")
      .lean();

    if (!initialOrder) {
      return res.status(404).json({ error: "Order not found." });
    }

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    // Push initial status immediately
    res.write(
      `data: ${JSON.stringify({
        orderNumber: initialOrder.orderNumber,
        status: initialOrder.status,
        updatedAt: initialOrder.updatedAt,
      })}\n\n`,
    );

    let lastStatus = initialOrder.status;

    // Poll database every 2 seconds for status change triggered by admin
    const intervalId = setInterval(async () => {
      try {
        const fresh = await Order.findById(initialOrder._id)
          .select("status updatedAt")
          .lean();
        if (fresh && fresh.status !== lastStatus) {
          lastStatus = fresh.status;
          res.write(
            `data: ${JSON.stringify({
              orderNumber: initialOrder.orderNumber,
              status: fresh.status,
              updatedAt: fresh.updatedAt,
            })}\n\n`,
          );
        }
      } catch (e) {
        // Suppress temporary read error
      }
    }, 2000);

    req.on("close", () => {
      clearInterval(intervalId);
    });
  }),
);

module.exports = router;
