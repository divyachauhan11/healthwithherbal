const express = require("express");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const asyncHandler = require("../middleware/asyncHandler");
const pagination = require("../utils/pagination");
const { productQuery, sorts, serializeProduct } = require("../utils/productQuery");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query, 24, 48);
    const filter = productQuery(req.query);
    const sort = sorts[req.query.sort] || { legacyId: 1, _id: 1 };
    const [items, total] = await Promise.all([
      Product.find(filter).select("-description").sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      items: items.map(({ legacyId, ...item }) => ({
        ...item,
        rating: Number(item.rating) || 0,
        reviews: Number(item.reviews) || 0,
        id: legacyId || item._id,
      })),
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  })
);

router.get(
  "/lookup",
  asyncHandler(async (req, res) => {
    const ids = String(req.query.ids || "").split(",").filter(Boolean).slice(0, 100);
    const objectIds = ids.filter((id) => mongoose.isValidObjectId(id));
    const legacyIds = ids.filter((id) => /^\d+$/.test(id)).map(Number).filter(Number.isSafeInteger);
    const items = await Product.find({ active: true, $or: [
      { _id: { $in: objectIds } }, { legacyId: { $in: legacyIds } },
    ] }).select("-description").limit(100).lean();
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
    const { legacyId, ...rest } = product;
    res.json({
      ...rest,
      rating: Number(rest.rating) || 0,
      reviews: Number(rest.reviews) || 0,
      id: legacyId || rest._id,
    });
  })
);

module.exports = router;
