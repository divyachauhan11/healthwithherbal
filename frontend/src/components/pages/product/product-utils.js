/**
 * Pure helpers for the product page: gallery images, cart quantities,
 * related products and review figures.
 */

/**
 * Gallery images of a product (its `images`, else its single `image`).
 * @param {object|null} product
 * @returns {string[]}
 */
export function getGalleryImages(product) {
  if (Array.isArray(product?.images) && product.images.length > 0) {
    // A repeated URL would make "next" land on the same photo twice.
    return [...new Set(product.images.filter(Boolean))];
  }
  if (product?.image) {
    return [product.image];
  }
  return [];
}

/**
 * Units of `product` already in the bag (matched by id, `_id` or `legacyId`).
 * @param {Array<string|number>} [cart]
 * @param {object|null} product
 * @returns {number}
 */
export const countProductInCart = (cart, product) =>
  (cart || []).filter((id) =>
    [product?.id, product?._id, product?.legacyId].some((productId) =>
      productId != null && String(productId) === String(id),
    ),
  ).length;

/**
 * Up to four other products: same category first, then same brand, then the rest.
 * @param {object|null} product
 * @param {Array<object>} products
 * @returns {Array<object>}
 */
export function getRelatedProducts(product, products) {
  if (!product) return [];
  const sameCategory = products.filter(
    (p) => p.category === product.category && p.id !== product.id,
  );
  const sameBrand = products.filter(
    (p) => p.brand === product.brand && p.id !== product.id,
  );
  const others = products.filter((p) => p.id !== product.id);
  const merged = Array.from(
    new Set([...sameCategory, ...sameBrand, ...others]),
  );
  return merged.slice(0, 4);
}

/**
 * Reviews from the storefront store data that belong to `product`.
 * @param {Array<object>} reviews
 * @param {object|null} product
 * @returns {Array<object>}
 */
export function matchProductReviews(reviews, product) {
  if (!reviews || reviews.length === 0 || !product) return [];
  return reviews.filter(
    (r) =>
      String(r.productId) === String(product.id) ||
      String(r.productId) === String(product._id) ||
      (product.legacyId && String(r.productId) === String(product.legacyId)),
  );
}

/**
 * Average rating (one decimal) of `reviews`, or `fallback` without reviews.
 * @param {Array<{rating?: number}>} reviews
 * @param {number} fallback
 * @returns {number}
 */
export const averageRating = (reviews, fallback) =>
  reviews.length > 0
    ? Number(
        (
          reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
          reviews.length
        ).toFixed(1),
      )
    : fallback;

/**
 * Review date as "Nov 20, 2026", or "Verified" when the review has no date.
 * @param {string} [createdAt]
 * @returns {string}
 */
export const formatReviewDate = (createdAt) =>
  createdAt
    ? new Date(createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Verified";

const ALLOWED_DESCRIPTION_TAGS = new Set([
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "BR",
  "P",
  "UL",
  "OL",
  "LI",
  "H3",
  "H4",
  "SPAN",
  "DIV",
  "A",
]);

const DROPPED_DESCRIPTION_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "SVG",
  "MATH",
  "TEMPLATE",
  "NOSCRIPT",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
]);

const SAFE_LINK_PROTOCOL = /^(https?:|mailto:|tel:|\/)/i;

function sanitizeDomNode(node, doc) {
  if (node.nodeType === 3) {
    return doc.createTextNode(node.nodeValue || "");
  }
  if (node.nodeType !== 1) {
    return null;
  }

  const tag = node.tagName.toUpperCase();
  if (DROPPED_DESCRIPTION_TAGS.has(tag)) {
    return null;
  }

  const fragment = doc.createDocumentFragment();
  if (!ALLOWED_DESCRIPTION_TAGS.has(tag)) {
    for (const child of Array.from(node.childNodes)) {
      const cleanChild = sanitizeDomNode(child, doc);
      if (cleanChild) fragment.appendChild(cleanChild);
    }
    return fragment;
  }

  const cleanEl = doc.createElement(tag.toLowerCase());
  if (tag === "A") {
    const rawHref = (node.getAttribute("href") || "").trim();
    if (SAFE_LINK_PROTOCOL.test(rawHref)) {
      cleanEl.setAttribute("href", rawHref);
      if (/^https?:/i.test(rawHref)) {
        cleanEl.setAttribute("target", "_blank");
        cleanEl.setAttribute("rel", "noopener noreferrer");
      }
    }
  }

  for (const child of Array.from(node.childNodes)) {
    const cleanChild = sanitizeDomNode(child, doc);
    if (cleanChild) cleanEl.appendChild(cleanChild);
  }
  return cleanEl;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeDescriptionFallback(html) {
  let cleaned = html;
  let prev;
  do {
    prev = cleaned;
    cleaned = cleaned.replace(
      /<(script|style|iframe|object|embed|svg|math|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    );
  } while (cleaned !== prev);

  const placeholders = [];
  cleaned = cleaned.replace(
    /<(\/?)(strong|b|em|i|u|br|p|ul|ol|li|h3|h4|span|div)\b[^>]*>/gi,
    (_, slash, tag) => {
      const token = `\u0000TAG${placeholders.length}\u0000`;
      const lower = tag.toLowerCase();
      placeholders.push(lower === "br" ? "<br>" : `<${slash ? "/" : ""}${lower}>`);
      return token;
    },
  );
  // Strip any remaining non-allowlisted HTML tags before escaping stray brackets.
  cleaned = cleaned.replace(/<\/?[a-z][^>]*>/gi, "");
  cleaned = escapeHtml(cleaned);
  return cleaned.replace(/\u0000TAG(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] || "");
}

/**
 * Sanitizes product description HTML (e.g. WordPress/WooCommerce `<strong>`
 * markup and `\n` line breaks) into an XSS-safe subset of formatting tags.
 * @param {string} [rawHtml]
 * @returns {string}
 */
export function sanitizeProductDescriptionHtml(rawHtml) {
  const normalized = String(rawHtml || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\\{1,2}r\\{1,2}n|\\{1,2}[nr]/g, "\n");
  if (!normalized) return "";

  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return sanitizeDescriptionFallback(normalized);
  }

  const parsed = new DOMParser().parseFromString(normalized, "text/html");
  const container = parsed.createElement("div");
  for (const child of Array.from(parsed.body.childNodes)) {
    const cleanChild = sanitizeDomNode(child, parsed);
    if (cleanChild) container.appendChild(cleanChild);
  }
  return container.innerHTML;
}
