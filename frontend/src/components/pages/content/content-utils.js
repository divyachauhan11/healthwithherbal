import {
  CONTACT_EMAIL,
  CONTENT_HERO_IMAGES,
  CONTENT_HERO_MODIFIERS,
  CONTENT_PAGE_ALIASES,
  CONTENT_PAGES,
  DEFAULT_CONTENT_PAGE,
  POLICY_BREADCRUMB_PAGES,
  POLICY_PAGES,
  POLICY_REMINDERS,
} from "./content-data";
import { deliveryChargeCopy } from "@/lib/delivery-charge";
import { money } from "@/lib/money";
import { DEFAULT_SHIPPING_OPTIONS } from "@/lib/store-market";

/** Plain mailto link of the customer-care inbox. */
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

/**
 * Resolve a content page label to a page that has copy: the label itself,
 * its alias, or the default content page for unknown labels (for example a
 * mistyped `/pages/<slug>`).
 * @param {string} page Requested content page label.
 * @returns {string} A key of `CONTENT_PAGES`.
 */
export function resolveContentPage(page) {
  if (hasOwn(CONTENT_PAGES, page)) return page;
  return hasOwn(CONTENT_PAGE_ALIASES, page) ? CONTENT_PAGE_ALIASES[page] : DEFAULT_CONTENT_PAGE;
}

/**
 * Replace the `{name}` placeholders in every text of a content value.
 * @param {*} value A text, or an array or object holding texts.
 * @param {Record<string, string>} texts Text for each placeholder name.
 * @returns {*}
 */
function fillPlaceholders(value, texts) {
  if (typeof value === "string") {
    return value.replace(/\{(\w+)\}/g, (placeholder, name) => (hasOwn(texts, name) ? texts[name] : placeholder));
  }
  if (Array.isArray(value)) return value.map((item) => fillPlaceholders(item, texts));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fillPlaceholders(item, texts)]));
  }
  return value;
}

/**
 * Texts for the shipping charge placeholders, from the store's delivery
 * options: the Priority Shipping charge and the Indian store's delivery charge.
 * @param {object[]} [shippingOptions] Delivery options from the store data.
 * @returns {Record<string, string>}
 */
function shippingChargeTexts(shippingOptions) {
  const options = Array.isArray(shippingOptions) && shippingOptions.length ? shippingOptions : DEFAULT_SHIPPING_OPTIONS;
  const priority = options.find((option) => option.method === "priority");
  const delivery = deliveryChargeCopy(options);
  return {
    priorityFee: money(priority ? priority.price : 0),
    deliveryChargeSummary: delivery.summary,
    deliveryChargeDetail: delivery.detail,
    deliveryChargeReminder: delivery.reminder,
  };
}

/**
 * Copy of a content page, with the shipping charges in force.
 * @param {string} page A key of `CONTENT_PAGES` (see {@link resolveContentPage}).
 * @param {object[]} [shippingOptions] Delivery options from the store data.
 * @returns {object}
 */
export function getContentPage(page, shippingOptions) {
  return fillPlaceholders(CONTENT_PAGES[page], shippingChargeTexts(shippingOptions));
}

/**
 * Describe which blocks a content page renders.
 * @param {string} page Content page label, e.g. "Shipping Policy".
 * @param {object[]} [shippingOptions] Delivery options from the store data.
 * @returns {{
 *   heroClassName: string,
 *   isStoryPage: boolean,
 *   isContactPage: boolean,
 *   isSitemapPage: boolean,
 *   isPolicyPage: boolean,
 *   showPolicyBreadcrumb: boolean,
 *   reminders: Array<[string, string]>|null,
 *   showReturnContactLink: boolean,
 * }}
 */
export function getContentPageLayout(page, shippingOptions) {
  const isPolicyPage = POLICY_PAGES.includes(page);
  return {
    heroClassName: `content-hero${hasOwn(CONTENT_HERO_MODIFIERS, page) ? CONTENT_HERO_MODIFIERS[page] : ""}`,
    heroImageSrc: hasOwn(CONTENT_HERO_IMAGES, page) ? CONTENT_HERO_IMAGES[page] : null,
    isStoryPage: page === "Our Story",
    isContactPage: page === "Contact Us",
    isSitemapPage: page === "Sitemap",
    isPolicyPage,
    showPolicyBreadcrumb: POLICY_BREADCRUMB_PAGES.includes(page),
    reminders: isPolicyPage ? fillPlaceholders(POLICY_REMINDERS[page], shippingChargeTexts(shippingOptions)) : null,
    showReturnContactLink: page === "Returns & Refunds",
  };
}

/**
 * Read the trimmed contact form values from a submitted form element.
 * @param {HTMLFormElement} formElement
 * @returns {{name: string, email: string, topic: string, message: string, website: string}}
 */
export function readContactForm(formElement) {
  const form = new FormData(formElement);
  return {
    name: String(form.get("name") || "").trim(),
    email: String(form.get("email") || "").trim(),
    topic: String(form.get("topic") || "General enquiry").trim(),
    message: String(form.get("message") || "").trim(),
    website: String(form.get("website") || ""),
  };
}

/**
 * Build a mailto link prefilled with a contact form enquiry (used as the
 * fallback when the message cannot be sent).
 * @param {{name: string, email: string, topic: string, message: string}} enquiry
 * @returns {string}
 */
export function buildContactMailto({ name, email, topic, message }) {
  const subject = `Website enquiry: ${topic}`;
  const body = `Name: ${name}\nEmail: ${email}\nEnquiry type: ${topic}\n\nMessage:\n${message}`;
  return `${CONTACT_MAILTO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Initial topic and message of the contact form; prefilled as a return
 * request when an order number is given.
 * @param {string} returnOrderNumber
 * @returns {{topic: string, message: string}}
 */
export function getContactFormDefaults(returnOrderNumber) {
  return {
    topic: returnOrderNumber ? "Returns" : "Product question",
    message: returnOrderNumber
      ? `I would like to request a return or exchange for order ${returnOrderNumber}. Please contact me with the next steps.`
      : "",
  };
}
