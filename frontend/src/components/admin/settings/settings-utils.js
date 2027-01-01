import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/** Most messages the storefront announcement bar can hold. */
export const MAX_ANNOUNCEMENTS = 12;

/** Number of parent categories featured on the homepage. */
export const FEATURED_CATEGORY_LIMIT = 4;

/**
 * The shipping charge an admin can change in this store: the delivery charge
 * of the Indian store, or the Priority Shipping charge of the international
 * store. `method` is the delivery option it belongs to, `field` its name in
 * the API, `max` the highest amount the API accepts.
 */
export const EDITABLE_SHIPPING_CHARGE = Object.freeze(
  IS_INTERNATIONAL_STORE
    ? {
        method: "priority",
        field: "priorityShippingFee",
        max: 500,
        step: "0.01",
        name: "Priority Shipping charge",
        unit: "US dollars",
        inputLabel: "Charge per order (US$)",
        description: "Customers choose between these shipping methods when they place an order.",
        help: "Standard Shipping is always free. The Priority Shipping charge applies to orders placed after you save it; orders already placed keep the charge they were paid with.",
      }
    : {
        method: "standard",
        field: "deliveryCharge",
        max: 5000,
        step: "1",
        name: "Delivery charge",
        unit: "rupees",
        inputLabel: "Charge per order (₹)",
        description: "This delivery charge is added to every order. Enter 0 to deliver free of charge.",
        help: "The charge applies to orders placed after you save it; orders already placed keep the charge they were paid with. A free-shipping coupon still waives it.",
      },
);

/**
 * A shipping charge typed by an admin, rounded to two decimals.
 * @param {string|number} value
 * @returns {number|null} null when it is not an amount from 0 to the highest the store accepts.
 */
export function parseShippingCharge(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const charge = Number(value);
  if (!Number.isFinite(charge) || charge < 0 || charge > EDITABLE_SHIPPING_CHARGE.max) return null;
  return Number(charge.toFixed(2));
}

/**
 * A saved charge as the text of its input: cents for dollars (`12.99`),
 * whole rupees without decimals (`100`).
 * @param {number} charge
 * @returns {string}
 */
export const shippingChargeInputValue = (charge) =>
  IS_INTERNATIONAL_STORE || !Number.isInteger(charge) ? charge.toFixed(2) : String(charge);

/** Event dispatched on `window` after the return/exchange setting is saved. */
export const RETURN_EXCHANGE_SETTING_EVENT = "hwh-return-exchange-setting";

/**
 * IDs from an API response as strings (empty when the list is missing).
 * @param {unknown} ids
 * @returns {string[]}
 */
export const toIdStrings = (ids) => (Array.isArray(ids) ? ids.map(String) : []);

/**
 * Announcement list after saving `value` as a new entry (`editing === "new"`) or in place
 * of the entry at index `editing`.
 * @param {string[]} announcements
 * @param {"new"|number} editing
 * @param {string} value
 * @returns {string[]}
 */
export const applyAnnouncementEdit = (announcements, editing, value) =>
  editing === "new"
    ? [...announcements, value]
    : announcements.map((item, index) => index === editing ? value : item);

/**
 * Rows of the announcements table: a blank "new" row first while adding, then one row
 * per announcement.
 * @param {string[]} announcements
 * @param {"new"|number|null} editing
 * @returns {Array<{id: string, isNew?: boolean, index?: number, announcement: string}>}
 */
export const toAnnouncementRows = (announcements, editing) => [
  ...(editing === "new" ? [{ id: "new", isNew: true, announcement: "" }] : []),
  ...announcements.map((announcement, index) => ({
    id: `${index}-${announcement}`,
    index,
    announcement,
  })),
];
