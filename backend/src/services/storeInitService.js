const crypto = require("node:crypto");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Brand = require("../models/Brand");
const Coupon = require("../models/Coupon");
const BlogPost = require("../models/BlogPost");
const ProductReview = require("../models/ProductReview");
const StoreSetting = require("../models/StoreSetting");
const config = require("../config");
const { isCouponExpired } = require("../utils/couponExpiry");
const { attachBlogMetrics } = require("../utils/blogMetrics");
const { createCachedLoader } = require("../utils/cachedLoader");
const { serializeProduct, PRODUCT_SUMMARY_SELECT } = require("../utils/productQuery");
const { BLOG_POST_STATUSES } = require("../constants/statuses");
const storeMarket = require("./storeMarket");

/** Active leaf categories (those that are not a parent of another category). */
async function getStoreCategories() {
  const [categories, parentIds] = await Promise.all([
    Category.find({ isActive: true, isParent: { $ne: true } }).sort({ name: 1 }).lean(),
    Category.distinct("parentId", { parentId: { $ne: null } }),
  ]);
  const parentIdSet = new Set(parentIds.map(String));
  return categories.filter((category) => !parentIdSet.has(String(category._id)));
}

async function getStoreNavigationCategories() {
  const [categories, parentIds] = await Promise.all([
    Category.find({ isActive: true }).sort({ name: 1 }).lean(),
    Category.distinct("parentId", { parentId: { $ne: null } }),
  ]);
  const parentIdSet = new Set(parentIds.map(String));
  return categories.map((category) => ({
    ...category,
    isParent: Boolean(category.isParent || parentIdSet.has(String(category._id))),
  }));
}

/**
 * Build the `/api/store/init` payload: what the storefront shell and home
 * page need (homepage product sections, categories, brands, coupons, recent
 * blog posts, reviews and store settings).
 * @returns {Promise<object>}
 */
async function buildStoreInit() {
  const [productGroups, categories, navigationCategories, brands, coupons, blogs, reviews, announcementSetting, featuredCategorySetting, returnExchangeSetting, priorityShippingFee] =
    await Promise.all([
      // Bounded homepage sections; the shop loads the catalogue page by page
      // from /api/products.
      Promise.all([
        Product.find({ active: true }).select(PRODUCT_SUMMARY_SELECT).sort({ createdAt: -1, _id: -1 }).limit(6).lean(),
        Product.find({ active: true }).select(PRODUCT_SUMMARY_SELECT).sort({ rating: -1, reviews: -1, _id: 1 }).limit(4).lean(),
        Product.find({ active: true, badge: /(^|,)\s*featured\s*(,|$)/i }).select(PRODUCT_SUMMARY_SELECT).sort({ createdAt: -1, _id: -1 }).limit(4).lean(),
      ]),
      getStoreCategories(),
      getStoreNavigationCategories(),
      Brand.find({ isActive: { $ne: false } }).sort({ name: 1 }).lean(),
      Coupon.find({ isActive: true })
        .sort({ createdAt: -1 })
        .lean()
        .then((items) => items.filter((coupon) => !isCouponExpired(coupon.expiresAt))),
      BlogPost.find({ status: BLOG_POST_STATUSES[1] })
        .populate("authorId", "name")
        .sort({ publishedAt: -1 })
        .limit(6)
        .lean(),
      ProductReview.find({ isApproved: true })
        .select("productId userId userName rating title comment createdAt")
        .populate("productId", "title legacyId")
        .populate("userId", "name")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      StoreSetting.findOne({ key: "announcements" }).lean(),
      StoreSetting.findOne({ key: "featuredParentCategories" }).lean(),
      StoreSetting.findOne({ key: "returnExchangeEnabled" }).lean(),
      storeMarket.getPriorityShippingFee(),
    ]);
  const shippingOptions = storeMarket.shippingOptions({ priorityFee: priorityShippingFee });

  const blogsWithMetrics = await attachBlogMetrics(blogs);

  const parentCategories = navigationCategories.filter((category) => category.isParent);
  const selectedFeaturedIds = Array.isArray(featuredCategorySetting?.value)
    ? featuredCategorySetting.value.map(String)
    : [];
  const availableParentIds = new Set(parentCategories.map((category) => String(category._id)));
  const featuredCategoryIds = selectedFeaturedIds.filter((id) => availableParentIds.has(id));
  const effectiveFeaturedCategoryIds = featuredCategoryIds.length
    ? featuredCategoryIds.slice(0, 4)
    : parentCategories.slice(0, 4).map((category) => String(category._id));

  const [latest, topRated, featured] = productGroups.map((items) =>
    items.map(serializeProduct),
  );
  const products = [
    ...new Map([...latest, ...topRated, ...featured].map((p) => [String(p._id), p])).values(),
  ];


  return {
    products,
    homeProducts: { latest, topRated, featured },
    categories,
    navigationCategories,
    featuredCategoryIds: effectiveFeaturedCategoryIds,
    brands,
    coupons,
    announcements: Array.isArray(announcementSetting?.value) ? announcementSetting.value : [],
    returnExchangeEnabled: returnExchangeSetting?.value !== false,
    market: config.storeMarket,
    currency: storeMarket.CURRENCY,
    shippingConfig: {
      freeShippingThreshold: null,
      defaultStandardRate: shippingOptions[0].price,
      currency: storeMarket.CURRENCY,
      // Delivery options the shopper chooses from, cheapest first.
      options: shippingOptions,
    },
    blogs: blogsWithMetrics.map((b) => ({
      ...b,
      author: b.author || b.authorId?.name || "Ayurvedic Practitioner",
      date: b.publishedAt
        ? new Date(b.publishedAt).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })
        : "",
      readTime: b.readTime || `${Math.max(3, Math.ceil((b.content || "").split(/\s+/).length / 180))} min read`,
    })),
    reviews: reviews.map((r) => ({
      ...r,
      reviewerName: r.userId?.name || "Verified Customer",
      productTitle: r.productId?.title || "",
      productId: r.productId?.legacyId || r.productId?._id,
    })),
  };
}

/**
 * The store init payload, serialised once and reused for every visitor.
 *
 * Every visitor requests this payload before anything is shown, and building
 * it takes a dozen database queries, so it is not rebuilt per request.
 * It is cached for `config.storeCacheTtlMs` and refreshed in the background;
 * {@link invalidateStoreInit} drops it as soon as the admin portal or a paid
 * order changes store data.
 */
const storeInitCache = createCachedLoader({
  name: "store init payload",
  ttlMs: config.storeCacheTtlMs,
  load: async () => {
    const body = JSON.stringify(await buildStoreInit());
    const etag = `W/"${crypto.createHash("sha1").update(body).digest("base64url")}"`;
    return { body, etag };
  },
});

/** @returns {Promise<{body: string, etag: string}>} Serialised payload and its ETag. */
const getStoreInit = () => storeInitCache.get();

/** Drop the cached payload after store data changed. */
const invalidateStoreInit = () => storeInitCache.invalidate();

/** Build the payload ahead of the first visitor (used at server start). */
const warmStoreInit = () => storeInitCache.warm();

module.exports = {
  getStoreCategories,
  getStoreNavigationCategories,
  getStoreInit,
  invalidateStoreInit,
  warmStoreInit,
};
