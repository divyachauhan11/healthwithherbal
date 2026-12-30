/**
 * Delivery charge added to every order shipped within India until an admin
 * sets another amount under Settings > Shipping charges (see
 * `getDeliveryCharge` in ./shippingCharges.js). There is one delivery option and
 * no free-delivery threshold; only a free-shipping coupon created in the
 * admin panel waives the charge.
 */
const DOMESTIC_DELIVERY_CHARGE = 100;

/** Charge for the only delivery option abroad. */
const INTERNATIONAL_DELIVERY_CHARGE = 450;

/**
 * Delivery charge for an order before any coupon is applied.
 * @param {object} [options] Order destination.
 * @param {boolean} [options.isDomestic] Whether the order ships within India.
 * @returns {number} Delivery charge in rupees.
 */
function deliveryChargeFor({ isDomestic = true } = {}) {
  return isDomestic ? DOMESTIC_DELIVERY_CHARGE : INTERNATIONAL_DELIVERY_CHARGE;
}

/**
 * Delivery method stored on an order. Orders within India always use the
 * single standard option; a stale storefront tab may still send the retired
 * "express" method, which is treated as standard. Returns null when the
 * method does not match the destination.
 * @param {object} options Requested method and destination.
 * @param {string} [options.requestedMethod] Method sent by the storefront.
 * @param {boolean} options.isDomestic Whether the order ships within India.
 * @returns {"standard"|"international_express"|null} Method to store.
 */
function resolveShippingMethod({ requestedMethod, isDomestic }) {
  const fallback = isDomestic ? "standard" : "international_express";
  const method = requestedMethod || fallback;
  if (isDomestic) {
    return method === "international_express" ? null : "standard";
  }
  return method === "international_express" ? method : null;
}

/**
 * Checks the same truthy minimum-order rule used by coupon checkout logic.
 * @param {number} subtotal Cart subtotal.
 * @param {number} minOrderAmount Coupon minimum amount.
 * @returns {boolean} Whether the subtotal meets the minimum.
 */
function meetsMinimumOrderAmount(subtotal, minOrderAmount) {
  return !minOrderAmount || subtotal >= minOrderAmount;
}

/**
 * Calculates a coupon adjustment using the existing rounding and cap rules.
 * @param {object} options Coupon and current shipping details.
 * @param {number} options.subtotal Cart subtotal.
 * @param {number} options.shipping Current shipping amount.
 * @param {string} options.discountType Coupon discount type.
 * @param {number} options.discountValue Coupon discount value.
 * @param {number} [options.maxDiscountAmount] Optional percentage cap.
 * @returns {{ discount: number, shipping: number }} Discount and adjusted shipping.
 */
function calculateCouponAdjustment({
  subtotal,
  shipping,
  discountType,
  discountValue,
  maxDiscountAmount,
}) {
  let discount = 0;
  let adjustedShipping = shipping;

  if (discountType === "percent") {
    discount = Number(((subtotal * discountValue) / 100).toFixed(2));
    if (maxDiscountAmount) {
      discount = Math.min(discount, maxDiscountAmount);
    }
  } else if (discountType === "fixed") {
    discount = Number(Math.min(discountValue, subtotal).toFixed(2));
  } else if (discountType === "free_shipping") {
    adjustedShipping = 0;
  }

  return { discount, shipping: adjustedShipping };
}

/**
 * Calculates the existing final order total with a zero floor and cent rounding.
 * @param {object} options Amounts used for the final total.
 * @param {number} options.subtotal Cart subtotal.
 * @param {number} options.discount Applied discount.
 * @param {number} options.shipping Shipping cost.
 * @returns {number} Final order total.
 */
function calculateOrderTotal({ subtotal, discount, shipping }) {
  return Number(Math.max(0, subtotal - discount + shipping).toFixed(2));
}

module.exports = {
  DOMESTIC_DELIVERY_CHARGE,
  INTERNATIONAL_DELIVERY_CHARGE,
  deliveryChargeFor,
  resolveShippingMethod,
  meetsMinimumOrderAmount,
  calculateCouponAdjustment,
  calculateOrderTotal,
};
