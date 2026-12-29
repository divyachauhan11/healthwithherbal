import { ProductBadgeField } from "../form-fields/ProductBadgeField";
import { CURRENCY_SYMBOL } from "@/lib/store-market";

/**
 * Product form fields for `FormModal entity="product"`.
 * @param {{isEditing: boolean, brands: Array, productCategories: Array}} context
 * @returns {{title: string, subtitle: string, fields: Array<object>}}
 */
export function buildProductSchema({ isEditing, brands, productCategories }) {
  return {
    title: isEditing ? "Edit Product" : "Add New Product",
    subtitle: isEditing
      ? "Update catalog details, pricing, photos, and available stock."
      : "Create a new catalog item with photos, pricing, and inventory.",
    fields: [
      {
        name: "title",
        label: "Product name",
        type: "text",
        span: "wide",
        required: true,
        placeholder: "e.g. Pure Organic Ashwagandha Root Powder",
      },
      {
        name: "sku",
        label: "SKU",
        type: "text",
        required: true,
        placeholder: "e.g. ASH-500G",
      },
      {
        name: "brand",
        label: "Brand",
        type: "select",
        required: true,
        placeholder: "Choose brand",
        options: brands.map((b) => ({ value: b.name, label: b.name })),
      },
      {
        name: "category",
        label: "Category",
        type: "select",
        required: true,
        placeholder: "Choose category",
        options: productCategories.map((c) => ({
          value: c.name,
          label: c.name,
        })),
      },
      {
        name: "stockQty",
        label: "Stock quantity",
        type: "number",
        min: 0,
        step: 1,
        required: true,
        placeholder: "0",
        defaultValue: 0,
        // No quantity is needed while the stock of the product is not tracked.
        hide: (form) => Boolean(form.noStockTracking),
      },
      {
        // Saved as `trackStock: false` (see `normalizeProductPayload`).
        name: "noStockTracking",
        label: "Do not track stock for this product",
        type: "checkbox",
        span: "wide",
        initialValue: (product) => product?.trackStock === false,
        help: "Customers can always order it and it never shows as out of stock. Untick this and enter a quantity to count stock again.",
      },
      {
        name: "original",
        label: `Regular price (${CURRENCY_SYMBOL})`,
        type: "number",
        min: 0,
        step: 0.01,
        required: true,
        placeholder: "e.g. 599.00",
      },
      {
        name: "price",
        label: `Sale price (${CURRENCY_SYMBOL})`,
        type: "number",
        min: 0,
        step: 0.01,
        required: true,
        placeholder: "e.g. 499.00",
      },
      {
        name: "badge",
        label: "Product badge (Promotion Tag)",
        type: "custom",
        render: ({ value, onChange }) => (
          <ProductBadgeField value={value} onChange={onChange} />
        ),
      },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        rows: 4,
        span: "wide",
        required: true,
        placeholder:
          "Describe the product benefits, ingredients, and usage instructions...",
      },
      {
        name: "benefits",
        label: "Why you’ll love it",
        type: "textarea",
        rows: 3,
        span: "wide",
        maxLength: 5000,
        placeholder: "The main benefits of this product, in a few lines.",
        help: "Shown on the product page under “Why you’ll love it”. Leave empty to hide that section.",
      },
      {
        name: "ingredientsDirections",
        label: "Ingredients & directions",
        type: "textarea",
        rows: 3,
        span: "wide",
        maxLength: 5000,
        placeholder: "Key ingredients, how to use it, storage and cautions.",
        help: "Shown on the product page under “Ingredients & directions”. Leave empty to hide that section.",
      },
      {
        name: "images",
        label: "Product Photos (Multiple uploads supported)",
        type: "images",
        multiple: true,
        maxImages: 9,
        span: "wide",
        description:
          "Upload up to 9 high-quality product images. The first photo will be used as the main storefront cover.",
      },
      {
        name: "active",
        label: "Visible in storefront (Active for customers to purchase)",
        type: "checkbox",
        span: "wide",
        defaultValue: true,
      },
    ],
  };
}

/**
 * Convert product form values to the API types (mutates `payload`).
 * @param {object} payload
 */
export function normalizeProductPayload(payload) {
  if (payload.price !== undefined) payload.price = Number(payload.price);
  if (payload.original !== undefined)
    payload.original = Number(payload.original);
  payload.trackStock = !payload.noStockTracking;
  delete payload.noStockTracking;
  // An untracked product may have no quantity; a tracked one always sends a number.
  if (!payload.trackStock && (payload.stockQty === "" || payload.stockQty == null)) delete payload.stockQty;
  if (payload.stockQty !== undefined)
    payload.stockQty = Number(payload.stockQty);
  if (payload.badge !== undefined) {
    payload.badge = payload.badge ? String(payload.badge).trim() : null;
  }
}
