const mongoose = require("mongoose");
const config = require("../config");

const productSchema = new mongoose.Schema(
  {
    brandId: { type: mongoose.Schema.Types.ObjectId, ref: "Brand", index: true },
    legacyId: { type: Number, required: true, unique: true, index: true },
    sku: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    brand: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, index: true },
    slug: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    category: { type: String, required: true, trim: true, index: true },
    type: { type: String, enum: ["concern", "form"], default: "form" },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviews: { type: Number, min: 0, default: 0 },
    original: { type: Number, min: 0, required: true },
    price: { type: Number, min: 0, required: true },
    salePrice: { type: Number, min: 0 },
    currency: { type: String, default: config.storeCurrency, uppercase: true },
    weightG: { type: Number, min: 0, default: 0 },
    stockQty: { type: Number, min: 0, default: 0 },
    // False = the store does not count stock for this product: it can always
    // be ordered, never shows as out of stock and its quantity is left alone.
    // Products saved before this field existed are tracked.
    trackStock: { type: Boolean, default: true },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    image: { type: String, default: "" },
    images: { type: [String], default: [] },
    badge: { type: String, default: null },
    description: { type: String, required: true },
    // Shown on the product page under "Why you'll love it" and
    // "Ingredients & directions". Empty hides that section.
    benefits: { type: String, default: "" },
    ingredientsDirections: { type: String, default: "" },
    active: { type: Boolean, default: true, index: true },
    avgRating: { type: Number, min: 0, max: 5, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

// Indexes for bounded catalog pages and server-side search.
productSchema.index({ title: "text", brand: "text", category: "text", description: "text", sku: "text" },
  { weights: { title: 10, sku: 10, brand: 5, category: 3, description: 1 }, name: "product_search" });
productSchema.index({ active: 1, legacyId: 1, _id: 1 });
productSchema.index({ active: 1, createdAt: -1, _id: -1 });
productSchema.index({ active: 1, price: 1, _id: 1 });
productSchema.index({ active: 1, rating: -1, reviews: -1, _id: 1 });
productSchema.index({ active: 1, reviews: -1, legacyId: 1, _id: 1 });
productSchema.index({ createdAt: -1, _id: -1 });
productSchema.index({ active: 1, stockQty: 1, title: 1, _id: 1 });

module.exports = mongoose.model("Product", productSchema);
