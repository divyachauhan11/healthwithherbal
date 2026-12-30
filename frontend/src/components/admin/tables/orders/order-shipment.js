import { ORDER_STATUSES } from "@/constants/statuses";

/** Couriers offered as suggestions in the shipment form; any other name can be typed. */
export const COURIER_SUGGESTIONS = [
  "Blue Dart",
  "Delhivery",
  "DTDC",
  "Ecom Express",
  "Ekart",
  "India Post",
  "Shadowfax",
  "Shiprocket",
  "The Professional Couriers",
  "Trackon",
  "Xpressbees",
];

/** Whether the order has a courier name or a tracking number. */
export const hasShipmentDetails = (order) => Boolean(order?.courierName || order?.trackingId);

/**
 * One-line shipment summary, e.g. "Delhivery · 1490812345678".
 * @param {Object} order
 * @param {string} [fallback] Text when no shipment details were added.
 * @returns {string}
 */
export const formatShipment = (order, fallback = "Not added yet") =>
  [order?.courierName, order?.trackingId].filter(Boolean).join(" · ") || fallback;

/**
 * Whether the shipment form should be offered: always for an order that has
 * details (so they can be corrected or removed), otherwise not for a
 * cancelled order, which was never dispatched.
 */
export const canEditShipment = (order) =>
  hasShipmentDetails(order) || order?.status !== ORDER_STATUSES[4];

/** An order that has not been dispatched yet (placed or processing). */
export const isAwaitingDispatch = (order) =>
  [ORDER_STATUSES[0], ORDER_STATUSES[1]].includes(order?.status);

/**
 * Fields of the shipment form. Built once per variant so the form keeps what
 * was typed while the modal re-renders.
 * @param {boolean} offerMarkShipped Add the "mark as shipped" checkbox.
 * @returns {Array<object>}
 */
const buildShipmentFields = (offerMarkShipped) => [
  {
    name: "courierName",
    label: "Courier name",
    type: "text",
    maxLength: 60,
    autoComplete: "off",
    required: (form) => Boolean(String(form.trackingId || "").trim()),
    suggestions: COURIER_SUGGESTIONS,
    placeholder: "e.g. Delhivery",
    help: "Pick a courier from the list or type its name.",
  },
  {
    name: "trackingId",
    label: "Tracking number",
    type: "text",
    // Same limit as the API (TRACKING_ID_MAX_LENGTH in backend/src/utils/orderShipment.js).
    maxLength: 60,
    autoComplete: "off",
    pattern: "[A-Za-z0-9][A-Za-z0-9 _\\-\\/.#]*",
    title: "Up to 60 letters, numbers, spaces and - _ / . #",
    placeholder: "e.g. 1490812345678",
    help: "The customer sees both on their order page. Leave both empty to remove them.",
  },
  ...(offerMarkShipped
    ? [{
      name: "markShipped",
      label: "Also mark this order as Shipped",
      type: "checkbox",
      span: "wide",
      defaultValue: true,
    }]
    : []),
];

const SHIPMENT_FIELDS = buildShipmentFields(false);
const SHIPMENT_FIELDS_WITH_STATUS = buildShipmentFields(true);

/** Shipment form fields for an order (with the "mark as shipped" box before dispatch). */
export const getShipmentFields = (order) =>
  isAwaitingDispatch(order) ? SHIPMENT_FIELDS_WITH_STATUS : SHIPMENT_FIELDS;
