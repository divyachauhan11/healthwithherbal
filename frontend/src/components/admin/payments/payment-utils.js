import { PAYMENT_STATUSES } from "@/constants/statuses";

/**
 * Customer name for payment and order records: first + last name, then `name`, then "Customer".
 * @param {object} [customer]
 * @returns {string}
 */
export const getCustomerDisplayName = (customer) =>
  [customer?.firstName, customer?.lastName].filter(Boolean).join(" ") || customer?.name || "Customer";

/**
 * One-line postal address of an order, shipping or customer record.
 * Shared by the payment details and return review dialogs.
 * @param {object} [address]
 * @param {string} fallback Text returned when the address has no parts.
 * @returns {string}
 */
export const formatOrderAddress = (address, fallback) => [
  address?.street || address?.line1 || address?.addressLine1,
  address?.line2 || address?.addressLine2,
  address?.city,
  address?.state,
  address?.postalCode,
  address?.country,
].filter(Boolean).join(", ") || fallback;

/**
 * Stored line total of an order item, or unit price × quantity when it is missing.
 * @param {object} item
 * @returns {number}
 */
export const getOrderItemTotal = (item) =>
  item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.quantity || 0);

/**
 * Shipping charge of an order (`shipping`, or the legacy `shippingFee`).
 * @param {object} order
 * @returns {number|undefined}
 */
export const getOrderShipping = (order) => order.shipping ?? order.shippingFee;

/**
 * Number of payments with the given status.
 * @param {Array<object>} rows
 * @param {string} status
 * @returns {number}
 */
export const countPaymentsWithStatus = (rows, status) =>
  rows.filter((payment) => payment.status === status).length;

/**
 * Totals for the payment summary cards and status filters.
 * @param {Array<object>} rows
 * @returns {{all: number, pending: number, paid: number, refunded: number}}
 */
export const countPayments = (rows) => ({
  all: rows.length,
  pending: countPaymentsWithStatus(rows, PAYMENT_STATUSES[0]),
  paid: countPaymentsWithStatus(rows, PAYMENT_STATUSES[2]),
  refunded: countPaymentsWithStatus(rows, PAYMENT_STATUSES[4]),
});

