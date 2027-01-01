const express = require("express");
const mongoose = require("mongoose");
const asyncHandler = require("../middleware/asyncHandler");
const Product = require("../models/Product");
const Brand = require("../models/Brand");
const Coupon = require("../models/Coupon");
const BlogPost = require("../models/BlogPost");
const BlogComment = require("../models/BlogComment");
const BlogLike = require("../models/BlogLike");
const BlogView = require("../models/BlogView");
const ProductReview = require("../models/ProductReview");
const Cart = require("../models/Cart");
const CartItem = require("../models/CartItem");
const { isCouponExpired } = require("../utils/couponExpiry");
const { attachBlogMetrics } = require("../utils/blogMetrics");
const {
  BLOG_POST_STATUSES,
  BLOG_COMMENT_STATUSES,
  REVIEW_STATUSES,
} = require("../constants/statuses");
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const { validate } = require("../middleware/validate");
const { optionalUserSession } = require("../middleware/userSession");
const escapeRegex = require("../utils/escapeRegex");
const {
  INTERNATIONAL_DELIVERY_CHARGE,
} = require("../services/pricingService");
const {
  getStoreCategories,
  getStoreInit,
} = require("../services/storeInitService");

const storeMarket = require("../services/storeMarket");

const router = express.Router();

/** Review fields shown publicly. The reviewer's email and order number are
 * private: together they identify an order. */
const PUBLIC_REVIEW_FIELDS = "productId userId userName rating title comment createdAt";
const MAX_REVIEWS_LISTED = 200;
const MAX_CART_LINES = 50;
const MAX_CART_QUANTITY = 20;

const optionalText = (maxLength) =>
  z.preprocess((value) => (value == null ? "" : value), z.string().trim().max(maxLength));
const reviewSchema = z.object({
  productId: optionalText(40),
  legacyId: z.preprocess(
    (value) => (value == null || value === "" ? undefined : Number(value)),
    z.number().int().positive().optional(),
  ),
  productTitle: optionalText(300),
  userName: optionalText(100),
  userEmail: z.preprocess(
    (value) => (value == null ? "" : value),
    z.string().trim().toLowerCase().max(254),
  ),
  orderNumber: optionalText(40),
  rating: z.coerce
    .number({ error: "Please provide a rating between 1 and 5 stars." })
    .int("Please provide a rating between 1 and 5 stars.")
    .min(1, "Please provide a rating between 1 and 5 stars.")
    .max(5, "Please provide a rating between 1 and 5 stars."),
  title: optionalText(150),
  comment: z
    .string({ error: "Please write a comment for your review." })
    .trim()
    .min(1, "Please write a comment for your review.")
    .max(2000, "Reviews can be up to 2,000 characters."),
});

/**
 * @param {unknown} value Cart session id sent by the browser.
 * @returns {string} The id when it is a plain token, else "".
 */
const cartSessionId = (value) =>
  typeof value === "string" && /^[A-Za-z0-9_-]{8,100}$/.test(value) ? value : "";
const isCouponUsageLimitReached = (coupon) =>
  coupon.usageLimit != null &&
  Number(coupon.usedCount || 0) >= Number(coupon.usageLimit);
const reviewSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many reviews were submitted. Please try again later." },
});
const cartSyncLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const blogViewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const blogInteractionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

// Indian postal PIN code prefixes by state/UT
const STATE_PIN_PREFIXES = {
  Jharkhand: ["81", "82", "83"],
  "Tamil Nadu": ["60", "61", "62", "63", "64"],
  Maharashtra: ["40", "41", "42", "43", "44"],
  Karnataka: ["56", "57", "58", "59"],
  Delhi: ["11"],
  "Uttar Pradesh": ["20", "21", "22", "23", "24", "25", "26", "27", "28"],
  Gujarat: ["36", "37", "38", "39"],
  Kerala: ["67", "68", "69"],
  "West Bengal": ["70", "71", "72", "73", "74"],
  Punjab: ["14", "15", "16"],
  Haryana: ["12", "13"],
  Rajasthan: ["30", "31", "32", "33", "34"],
  "Madhya Pradesh": ["45", "46", "47", "48"],
  Bihar: ["80", "81", "82", "84", "85"],
  "Andhra Pradesh": ["51", "52", "53"],
  Telangana: ["50"],
  Assam: ["78"],
  Odisha: ["75", "76", "77"],
};

// GET /api/store/init - Full store data in a single call (cached, see storeInitService)
router.get(
  "/init",
  asyncHandler(async (_req, res) => {
    const { body, etag } = await getStoreInit();
    // Express answers 304 by itself when the request's If-None-Match matches.
    res.set({ ETag: etag, "Cache-Control": "no-cache" });
    res.type("application/json").send(body);
  }),
);

/** Most addresses of one kind listed for the sitemap (a sitemap file holds 50,000 at most). */
const SITEMAP_ENTRY_LIMIT = 20000;

// GET /api/store/sitemap - Addresses of every product on sale and every
// published article, for the storefront's sitemap.xml.
router.get(
  "/sitemap",
  asyncHandler(async (_req, res) => {
    const [products, blogs] = await Promise.all([
      Product.find({ active: true })
        .select("slug legacyId updatedAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(SITEMAP_ENTRY_LIMIT)
        .lean(),
      BlogPost.find({ status: BLOG_POST_STATUSES[1] })
        .select("slug updatedAt publishedAt")
        .sort({ publishedAt: -1 })
        .limit(SITEMAP_ENTRY_LIMIT)
        .lean(),
    ]);
    res.set("Cache-Control", "public, max-age=300");
    res.json({
      products: products
        .map((product) => ({
          // Same address the storefront opens a product at: its slug, else its number.
          slug: String(product.slug || product.legacyId || ""),
          updatedAt: product.updatedAt || null,
        }))
        .filter((product) => product.slug),
      blogs: blogs
        .filter((post) => post.slug)
        .map((post) => ({ slug: String(post.slug), updatedAt: post.updatedAt || post.publishedAt || null })),
    });
  }),
);

// GET /api/categories
router.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const categories = await getStoreCategories();
    res.json(categories);
  }),
);

// GET /api/brands
router.get(
  "/brands",
  asyncHandler(async (_req, res) => {
    const brands = await Brand.find({ isActive: { $ne: false } })
      .sort({ name: 1 })
      .lean();
    res.json(brands);
  }),
);

// GET /api/coupons
router.get(
  "/coupons",
  asyncHandler(async (_req, res) => {
    const coupons = (await Coupon.find({ isActive: true }).lean()).filter(
      (coupon) =>
        !isCouponExpired(coupon.expiresAt) &&
        !isCouponUsageLimitReached(coupon),
    );
    res.json(coupons);
  }),
);

// GET /api/coupons/validate?code=...
router.get(
  "/coupons/validate",
  asyncHandler(async (req, res) => {
    const code = String(req.query.code || "")
      .trim()
      .toUpperCase();
    if (!code)
      return res.status(400).json({ error: "Coupon code is required." });

    const coupon = await Coupon.findOne({ code, isActive: true }).lean();

    if (
      !coupon ||
      isCouponExpired(coupon.expiresAt) ||
      isCouponUsageLimitReached(coupon)
    )
      return res.status(404).json({ error: "Invalid or expired coupon code." });
    res.json({ valid: true, coupon });
  }),
);

// POST /api/shipping/estimate - Delivery options and charges for a destination
router.post(
  "/shipping/estimate",
  asyncHandler(async (req, res) => {
    if (storeMarket.IS_INTERNATIONAL) {
      const country = String(req.body?.country || "").trim().slice(0, 80);
      const cleanZip = String(req.body?.postalCode || "").trim().slice(0, 20);
      if (!storeMarket.deliversTo(country)) {
        return res.status(400).json({
          error:
            country.toLowerCase() === "india"
              ? "This store delivers outside India. Please use our Indian store for delivery within India."
              : "Please choose the country your order should be delivered to.",
        });
      }
      const rates = storeMarket
        .shippingOptions(await storeMarket.getShippingCharges())
        .map((option) => ({ ...option, isFree: option.price === 0 }));
      const priority = rates.find((rate) => rate.method === "priority");
      const priorityNote = priority
        ? ", Priority Shipping is $" + priority.price.toFixed(2) + " (3-7 business days)"
        : "";
      return res.json({
        country,
        postalCode: cleanZip,
        eligibleForFreeShipping: true,
        rates,
        message: "Delivery to " + country + ": Standard Shipping is free (10-25 business days)" + priorityNote + ".",
      });
    }

    const {
      country = "India",
      province = "Jharkhand",
      postalCode = "",
      orderTotal = 0,
    } = req.body || {};
    const cleanZip = String(postalCode || "").trim();

    if (!cleanZip) {
      return res.status(400).json({
        error: `Please enter a postal PIN code for ${province}, ${country}`,
      });
    }

    if (country === "India") {
      if (!/^\d{6}$/.test(cleanZip)) {
        return res.status(400).json({
          error: `Enter a valid PIN code for ${province}, ${country}`,
        });
      }

      const prefixes = STATE_PIN_PREFIXES[province];
      if (prefixes && prefixes.length > 0) {
        const matches = prefixes.some((pfx) => cleanZip.startsWith(pfx));
        if (!matches) {
          return res.status(400).json({
            error: `Enter a valid PIN code for ${province}, ${country}`,
          });
        }
      }

      const today = new Date();
      const minDate = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000);
      const maxDate = new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000);
      const opts = { day: "numeric", month: "long" };

      // One delivery option with one flat charge (set in the admin portal);
      // nothing is free by order value.
      const [delivery] = storeMarket.shippingOptions(await storeMarket.getShippingCharges());
      const chargeText = delivery.price === 0
        ? "Free"
        : `₹${Number.isInteger(delivery.price) ? delivery.price : delivery.price.toFixed(2)}`;
      return res.json({
        country,
        province,
        postalCode: cleanZip,
        eligibleForFreeShipping: delivery.price === 0,
        deliveryWindow: `${minDate.toLocaleDateString("en-IN", opts)} - ${maxDate.toLocaleDateString("en-IN", opts)}`,
        rates: [
          {
            name: delivery.name,
            price: delivery.price,
            currency: "INR",
            estimatedDays: delivery.estimatedDays,
            isFree: delivery.price === 0,
          },
        ],
        message: `Delivery to ${province}: ${chargeText} (Estimated delivery in 3-5 days)`,
      });
    }

    // International Shipping
    return res.json({
      country,
      province,
      postalCode: cleanZip,
      eligibleForFreeShipping: false,
      rates: [
        {
          name: "International Express",
          price: INTERNATIONAL_DELIVERY_CHARGE,
          currency: "INR",
          estimatedDays: "7-10 business days",
          isFree: false,
        },
      ],
      message: `International Express: Rs. ${INTERNATIONAL_DELIVERY_CHARGE.toFixed(2)} to ${country} (Estimated delivery in 7-10 days)`,
    });
  }),
);

// GET /api/cart?sessionId=... - Get user/session cart from MongoDB
router.get(
  "/cart",
  asyncHandler(async (req, res) => {
    const sessionId = cartSessionId(req.query.sessionId);
    if (!sessionId) {
      return res.json({ cart: null, items: [] });
    }

    const cart = await Cart.findOne({ sessionId }).populate("couponId").lean();
    if (!cart) {
      return res.json({ cart: null, items: [] });
    }

    const cartItems = await CartItem.find({ cartId: cart._id })
      .populate("productId")
      .lean();

    res.json({
      cart,
      items: cartItems.map((ci) => ({
        id: ci.productId?.legacyId || ci.productId?._id,
        quantity: ci.quantity,
        priceSnapshot: ci.priceSnapshot,
        product: ci.productId,
      })),
    });
  }),
);

// POST /api/cart/sync - Sync cart state, quantities, and orderNote to MongoDB
router.post(
  "/cart/sync",
  cartSyncLimiter,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    // Every value is forced to its expected type: an object in place of the
    // session id would be read by MongoDB as a query operator and match
    // another visitor's cart.
    const sessionId = cartSessionId(body.sessionId);
    const items = Array.isArray(body.items) ? body.items.slice(0, MAX_CART_LINES) : [];
    const orderNote = typeof body.orderNote === "string" ? body.orderNote.slice(0, 1000) : "";
    const couponCode = typeof body.couponCode === "string" ? body.couponCode.trim().slice(0, 40) : "";
    if (!sessionId) {
      return res
        .status(400)
        .json({ error: "A valid sessionId is required to sync cart." });
    }

    const hasOrderNote = Object.prototype.hasOwnProperty.call(body, "orderNote");
    const hasCouponCode = Object.prototype.hasOwnProperty.call(body, "couponCode");
    let couponDoc = null;
    if (hasCouponCode && couponCode) {
      couponDoc = await Coupon.findOne({
        code: couponCode.toUpperCase(),
        isActive: true,
      })
        .select("_id")
        .lean();
    }

    let cart = await Cart.findOne({ sessionId });
    if (!cart) {
      cart = await Cart.create({
        sessionId,
        orderNote: hasOrderNote ? orderNote : "",
        couponId: hasCouponCode ? couponDoc?._id || null : null,
      });
    } else {
      if (hasOrderNote) cart.orderNote = orderNote;
      if (hasCouponCode) cart.couponId = couponDoc?._id || null;
      await cart.save();
    }

    // Synchronize CartItem documents
    await CartItem.deleteMany({ cartId: cart._id });

    if (items.length > 0) {
      const legacyIds = items
        .map((it) => Number(it?.id || it?.productId))
        .filter(Number.isSafeInteger);
      const products = await Product.find({
        legacyId: { $in: legacyIds },
        active: true,
      }).lean();

      const itemsToInsert = [];
      for (const item of items) {
        const prodId = Number(item?.id || item?.productId);
        const matched = products.find((p) => p.legacyId === prodId);
        if (matched) {
          itemsToInsert.push({
            cartId: cart._id,
            productId: matched._id,
            quantity: Math.min(MAX_CART_QUANTITY, Math.max(1, Math.floor(Number(item.quantity)) || 1)),
            priceSnapshot: matched.price,
          });
        }
      }

      if (itemsToInsert.length > 0) {
        await CartItem.insertMany(itemsToInsert);
      }
    }

    res.json({ success: true, cartId: cart._id, orderNote: cart.orderNote });
  }),
);

// GET /api/blogs
router.get(
  "/blogs",
  asyncHandler(async (_req, res) => {
    const blogs = await BlogPost.find({ status: BLOG_POST_STATUSES[1] })
      .populate("authorId", "name")
      .sort({ publishedAt: -1 })
      .lean();
    const blogsWithMetrics = await attachBlogMetrics(blogs);

    res.json(
      blogsWithMetrics.map((b) => ({
        ...b,
        author: b.author || b.authorId?.name || "Dr. Ananya Sharma, BAMS",
        date: b.publishedAt
          ? new Date(b.publishedAt).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })
          : "",
        readTime: b.readTime || `${Math.max(3, Math.ceil((b.content || "").split(/\s+/).length / 180))} min read`,
      })),
    );
  }),
);

// GET /api/blogs/:slug
router.get(
  "/blogs/:slug",
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({
      slug: req.params.slug,
      status: BLOG_POST_STATUSES[1],
    })
      .populate("authorId", "name")
      .lean();

    if (!post) return res.status(404).json({ error: "Blog post not found." });
    res.json({
      ...post,
      author: post.author || post.authorId?.name || "Dr. Ananya Sharma, BAMS",
      date: post.publishedAt
        ? new Date(post.publishedAt).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })
        : "",
      readTime: post.readTime || `${Math.max(3, Math.ceil((post.content || "").split(/\s+/).length / 180))} min read`,
    });
  }),
);

router.get(
  "/blogs/:slug/community",
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: BLOG_POST_STATUSES[1] })
      .select("_id viewsCount allowComments")
      .lean();
    if (!post) return res.status(404).json({ error: "Blog post not found." });

    const sessionId = String(req.query.sessionId || "").trim();
    const [likes, commentCount, comments, liked] = await Promise.all([
      BlogLike.countDocuments({ postId: post._id }),
      BlogComment.countDocuments({ postId: post._id, status: BLOG_COMMENT_STATUSES[1] }),
      BlogComment.find({ postId: post._id, status: BLOG_COMMENT_STATUSES[1] })
        .select("authorName content createdAt")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      sessionId
        ? BlogLike.exists({ postId: post._id, sessionId })
        : Promise.resolve(false),
    ]);
    res.json({
      likes,
      comments: commentCount,
      views: post.viewsCount || 0,
      liked: Boolean(liked),
      allowComments: post.allowComments !== false,
      items: comments,
    });
  }),
);

router.post(
  "/blogs/:slug/view",
  blogViewLimiter,
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: BLOG_POST_STATUSES[1] }).select("_id");
    if (!post) return res.status(404).json({ error: "Blog post not found." });
    const sessionId = String(req.body?.sessionId || "").trim().slice(0, 100);
    if (sessionId.length < 16) return res.status(400).json({ error: "A valid visitor session is required." });
    const priorView = await BlogView.exists({ postId: post._id, sessionId });
    if (!priorView) {
      await BlogView.create({ postId: post._id, sessionId });
      await BlogPost.updateOne({ _id: post._id }, { $inc: { viewsCount: 1 } });
    }
    res.json({ success: true });
  }),
);

router.post(
  "/blogs/:slug/like",
  blogInteractionLimiter,
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: BLOG_POST_STATUSES[1] }).select("_id");
    if (!post) return res.status(404).json({ error: "Blog post not found." });
    const sessionId = String(req.body?.sessionId || "").trim();
    if (sessionId.length < 16 || sessionId.length > 100) {
      return res.status(400).json({ error: "A valid visitor session is required to like this article." });
    }
    try {
      await BlogLike.updateOne(
        { postId: post._id, sessionId },
        { $setOnInsert: { postId: post._id, sessionId } },
        { upsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    res.json({ liked: true, likes: await BlogLike.countDocuments({ postId: post._id }) });
  }),
);

router.delete(
  "/blogs/:slug/like",
  blogInteractionLimiter,
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: BLOG_POST_STATUSES[1] }).select("_id");
    if (!post) return res.status(404).json({ error: "Blog post not found." });
    const sessionId = String(req.query.sessionId || "").trim();
    if (!sessionId) return res.status(400).json({ error: "A visitor session is required to remove a like." });
    await BlogLike.deleteOne({ postId: post._id, sessionId });
    res.json({ liked: false, likes: await BlogLike.countDocuments({ postId: post._id }) });
  }),
);

router.get(
  "/blogs/:slug/comments",
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: BLOG_POST_STATUSES[1] }).select("_id");
    if (!post) return res.status(404).json({ error: "Blog post not found." });
    const items = await BlogComment.find({ postId: post._id, status: BLOG_COMMENT_STATUSES[1] })
      .select("authorName content createdAt")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ items });
  }),
);

router.post(
  "/blogs/:slug/comments",
  blogInteractionLimiter,
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: BLOG_POST_STATUSES[1] }).select("_id allowComments");
    if (!post) return res.status(404).json({ error: "Blog post not found." });
    if (post.allowComments === false) return res.status(403).json({ error: "Comments are closed for this article." });
    const authorName = String(req.body?.authorName || "").trim();
    const authorEmail = String(req.body?.authorEmail || "").trim().toLowerCase();
    const content = String(req.body?.content || "").trim();
    if (authorName.length < 2 || authorName.length > 100) {
      return res.status(400).json({ error: "Name must be between 2 and 100 characters." });
    }
    if (authorEmail.length > 254 || (authorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorEmail))) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (content.length < 3 || content.length > 2000) {
      return res.status(400).json({ error: "Comment must be between 3 and 2,000 characters." });
    }
    await BlogComment.create({ postId: post._id, authorName, authorEmail, content, status: BLOG_COMMENT_STATUSES[0] });
    await BlogPost.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } });
    res.status(201).json({ message: "Your comment was submitted and is awaiting approval." });
  }),
);

// GET /api/reviews
router.get(
  "/reviews",
  asyncHandler(async (req, res) => {
    const filter = { isApproved: true };
    if (req.query.productId) {
      if (mongoose.isValidObjectId(req.query.productId)) {
        filter.productId = req.query.productId;
      } else {
        const legacyId = Number(req.query.productId);
        const prod = Number.isSafeInteger(legacyId)
          ? await Product.findOne({ legacyId }).select("_id").lean()
          : null;
        // An unknown product has no reviews; without this the filter would
        // fall back to every review in the store.
        if (!prod) return res.json([]);
        filter.productId = prod._id;
      }
    }

    const reviews = await ProductReview.find(filter)
      .select(PUBLIC_REVIEW_FIELDS)
      .populate("productId", "title legacyId")
      .populate("userId", "name")
      .sort({ createdAt: -1 })
      .limit(MAX_REVIEWS_LISTED)
      .lean();

    res.json(
      reviews.map((r) => ({
        ...r,
        reviewerName: r.userId?.name || r.userName || "Verified Customer",
        productTitle: r.productId?.title || "",
        productId: r.productId?.legacyId || r.productId?._id,
      })),
    );
  }),
);

// POST /api/reviews - Customer submits a review; it is published after moderation
router.post(
  "/reviews",
  reviewSubmitLimiter,
  optionalUserSession,
  validate(reviewSchema, {
    onInvalid: (res, parsed) =>
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Please check your review and try again.",
      }),
  }),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;

    let product = null;
    if (data.productId && mongoose.isValidObjectId(data.productId)) {
      product = await Product.findById(data.productId).select("_id").lean();
    } else if (data.legacyId) {
      product = await Product.findOne({ legacyId: data.legacyId }).select("_id").lean();
    } else if (data.productTitle) {
      product = await Product.findOne({
        title: new RegExp(`^${escapeRegex(data.productTitle)}$`, "i"),
      })
        .select("_id")
        .lean();
    }
    if (!product) {
      return res
        .status(400)
        .json({ error: "Valid product ID is required to submit a review." });
    }

    if (data.orderNumber) {
      const alreadyReviewed = await ProductReview.exists({
        orderNumber: data.orderNumber,
        productId: product._id,
      });
      if (alreadyReviewed) {
        return res.status(400).json({
          error: "You have already submitted a review for this product on this order.",
        });
      }
    }

    // A review is attributed to an account only when that customer is signed
    // in; a user id or email in the request does not link it to anyone.
    const review = await ProductReview.create({
      productId: product._id,
      userId: req.user?._id || null,
      userName: data.userName || "Verified Buyer",
      userEmail: data.userEmail,
      orderNumber: data.orderNumber,
      rating: data.rating,
      title: data.title,
      comment: data.comment,
      status: REVIEW_STATUSES[0],
      isApproved: false,
    });

    res.status(201).json({
      success: true,
      message:
        "Review submitted successfully! It will appear on the store once approved by our moderation team.",
      review: { _id: review._id, rating: review.rating, status: review.status },
    });
  }),
);

module.exports = router;
