const express = require("express");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const asyncHandler = require("../middleware/asyncHandler");
const pagination = require("../utils/pagination");
const { productQuery, resolveProductQuery, sorts, serializeProduct, PRODUCT_SUMMARY_SELECT } = require("../utils/productQuery");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query, 24, 48);
    const filter = await resolveProductQuery(Product, req.query);
    const sort = sorts[req.query.sort] || { legacyId: 1, _id: 1 };
    const [items, total] = await Promise.all([
      Product.find(filter).select(PRODUCT_SUMMARY_SELECT).sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      items: items.map(serializeProduct),
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  })
);

/** Facet counts are the same for every visitor of a view; keep them briefly. */
const FACET_CACHE_TTL_MS = 60 * 1000;
const MAX_CACHED_VIEWS = 300;
const facetCache = new Map();

/** Aggregation stages counting products per lower-cased value of `field`. */
const countBy = (field) => [
  {
    $group: {
      _id: { $toLower: { $trim: { input: { $ifNull: ["$" + field, ""] } } } },
      count: { $sum: 1 },
    },
  },
];

// GET /api/products/facets - How many products of a catalogue view fall in
// each category and brand, and the view's price range. The shop sidebar uses
// it to show counts, to leave out options that would return nothing in that
// view and to set the ends of the price slider. Sidebar
// selections and the search text are deliberately not part of it.
router.get(
  "/facets",
  asyncHandler(async (req, res) => {
    const view = {
      view: req.query.view,
      viewCategory: req.query.viewCategory,
      facet: req.query.facet,
    };
    const key = JSON.stringify(view);
    const cached = facetCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return res.json(cached.body);

    const [result] = await Product.aggregate([
      { $match: productQuery(view) },
      {
        $facet: {
          categories: countBy("category"),
          brands: countBy("brand"),
          total: [{ $count: "count" }],
          price: [{ $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } }],
        },
      },
    ]);
    const toMap = (rows) =>
      Object.fromEntries(rows.filter((row) => row._id).map((row) => [row._id, row.count]));
    const body = {
      categories: toMap(result.categories),
      brands: toMap(result.brands),
      total: result.total[0]?.count || 0,
      // Lowest and highest price in the view: the bounds of the price slider.
      price: {
        min: Math.floor(Number(result.price[0]?.min) || 0),
        max: Math.ceil(Number(result.price[0]?.max) || 0),
      },
    };

    if (facetCache.size >= MAX_CACHED_VIEWS) facetCache.clear();
    facetCache.set(key, { body, expiresAt: Date.now() + FACET_CACHE_TTL_MS });
    res.json(body);
  }),
);

router.get(
  "/lookup",
  asyncHandler(async (req, res) => {
    const ids = String(req.query.ids || "").split(",").filter(Boolean).slice(0, 100);
    const objectIds = ids.filter((id) => mongoose.isValidObjectId(id));
    const legacyIds = ids.filter((id) => /^\d+$/.test(id)).map(Number).filter(Number.isSafeInteger);
    const items = await Product.find({ active: true, $or: [
      { _id: { $in: objectIds } }, { legacyId: { $in: legacyIds } },
    ] }).select(PRODUCT_SUMMARY_SELECT).limit(100).lean();
    res.json({ items: items.map(serializeProduct) });
  }),
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const numericId = Number(req.params.id);
    const conditions = Number.isSafeInteger(numericId) ? [{ legacyId: numericId }] : [];
    if (mongoose.isValidObjectId(req.params.id)) conditions.push({ _id: req.params.id });
    conditions.push({ slug: String(req.params.id).slice(0, 200).toLowerCase() });

    const product = await Product.findOne({ active: true, $or: conditions }).lean();
    if (!product) return res.status(404).json({ error: "Product not found." });
    res.json(serializeProduct(product));
  })
);

/** Forget the cached counts after an admin change, so the shop sidebar matches the catalogue. */
router.clearProductFacetCache = () => facetCache.clear();

module.exports = router;
