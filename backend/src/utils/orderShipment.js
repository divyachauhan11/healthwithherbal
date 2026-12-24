const { ORDER_STATUSES } = require("../constants/statuses");

/** Longest courier name stored for an order. */
const COURIER_NAME_MAX_LENGTH = 60;
/** Longest tracking number stored for an order. */
const TRACKING_ID_MAX_LENGTH = 40;

/** Courier names: letters of any script, digits, spaces and simple punctuation. */
const COURIER_NAME_PATTERN = /^[\p{L}\p{M}\p{N} .&'’()/-]*$/u;
/** Tracking numbers: start with a letter or digit, then letters, digits, spaces and - _ / . # */
const TRACKING_ID_PATTERN = /^(?:[A-Za-z0-9][A-Za-z0-9 _\-/.#]*)?$/;

/** Trim and collapse runs of whitespace, so "Blue   Dart " is stored as "Blue Dart". */
const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

/**
 * Decides what an order's shipment details become when an admin saves them.
 * Both values empty removes the details. A tracking number is only useful
 * with the courier it belongs to, and a cancelled order was never dispatched.
 *
 * @param {{status?: string, courierName?: string, trackingId?: string}} input
 *   The order's current status and the submitted values.
 * @returns {{courierName: string, trackingId: string} | {error: string, field?: string, conflict?: boolean}}
 *   Cleaned values to store, or why they were refused (`conflict` marks an
 *   order state problem rather than a problem with the submitted fields).
 */
function planShipmentUpdate({ status, courierName, trackingId } = {}) {
  const courier = tidy(courierName);
  const tracking = tidy(trackingId);

  if (courier.length > COURIER_NAME_MAX_LENGTH || !COURIER_NAME_PATTERN.test(courier)) {
    return { error: "Enter the courier name using letters, numbers and simple punctuation.", field: "courierName" };
  }
  if (tracking.length > TRACKING_ID_MAX_LENGTH || !TRACKING_ID_PATTERN.test(tracking)) {
    return { error: "Enter the tracking number using letters, numbers, spaces and - _ / . # only.", field: "trackingId" };
  }
  if (tracking && !courier) {
    return { error: "Enter the courier name for this tracking number.", field: "courierName" };
  }
  if ((courier || tracking) && status === ORDER_STATUSES[4]) {
    return { error: "This order is cancelled, so shipment details cannot be added to it.", conflict: true };
  }
  return { courierName: courier, trackingId: tracking };
}

module.exports = {
  COURIER_NAME_MAX_LENGTH,
  TRACKING_ID_MAX_LENGTH,
  planShipmentUpdate,
};
