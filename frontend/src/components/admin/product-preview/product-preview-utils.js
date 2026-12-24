/**
 * Build the product a customer would see from the unsaved form values, so
 * the storefront components can draw it before anything is saved.
 * @param {object} form Product form values.
 * @param {string[]} images Uploaded photo URLs, cover first.
 * @param {object|null} [initial] Saved product being edited.
 * @returns {object}
 */
export function buildPreviewProduct(form, images, initial = null) {
  const price = Math.max(0, Number(form.price) || 0);
  const original = Math.max(0, Number(form.original) || 0);
  const photos = (images || []).filter(Boolean);
  const stock = form.stockQty === "" || form.stockQty === undefined ? 0 : Number(form.stockQty) || 0;
  return {
    id: initial?._id || "preview",
    _id: initial?._id || "preview",
    title: String(form.title || "").trim() || "Product name",
    brand: form.brand || "Brand",
    category: form.category || "Category",
    description: form.description || "",
    benefits: form.benefits || "",
    ingredientsDirections: form.ingredientsDirections || "",
    badge: form.badge || "",
    price,
    // The storefront strikes through the regular price; without one it
    // shows the sale price alone.
    original: original || price,
    stockQty: stock,
    trackStock: !form.noStockTracking,
    image: photos[0] || "",
    images: photos,
    rating: Number(initial?.rating) || 0,
    reviews: Number(initial?.reviews) || 0,
    active: form.active !== false,
  };
}

/**
 * Things a customer would notice are missing or wrong, in plain words.
 * @param {object} product Result of `buildPreviewProduct`.
 * @param {object} form
 * @returns {string[]}
 */
export function previewWarnings(product, form) {
  const warnings = [];
  if (!String(form.title || "").trim()) warnings.push("The product has no name yet.");
  if (!product.images.length) warnings.push("No photo added: customers will see an empty image.");
  if (!product.price) warnings.push("The sale price is empty or zero.");
  if (Number(form.original) > 0 && product.price > Number(form.original)) {
    warnings.push("The sale price is higher than the regular price.");
  }
  if (!String(form.description || "").trim()) warnings.push("No description: a standard text is shown instead.");
  if (product.trackStock && product.stockQty <= 0) warnings.push("Stock is 0: the product shows as out of stock.");
  if (!product.active) warnings.push("“Visible in storefront” is off: customers will not see this product.");
  return warnings;
}
