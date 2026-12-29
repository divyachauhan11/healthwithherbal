import { formatPrice } from "./cart-utils";
import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * Expanded price breakdown: MRP total, product discounts, coupon and shipping.
 * @param {object} props
 * @param {number} props.rawMrpTotal MRP total of all line items.
 * @param {number} props.itemSavings MRP minus selling total.
 * @param {object|null} props.appliedCoupon Applied coupon, if any.
 * @param {number} props.couponDiscount Coupon discount amount.
 * @param {number} props.shippingCost Delivery charge (0, with a free-shipping coupon, shows "FREE").
 * @param {string} [props.shippingLabel] Label of the delivery charge line.
 */
export function CartPriceBreakdown({
  rawMrpTotal,
  itemSavings,
  appliedCoupon,
  couponDiscount,
  shippingCost,
  shippingLabel = "Delivery charge",
}) {
  return (
    <div className="cart-breakdown-panel">
      <div className="cart-breakdown-row">
        <span>{IS_INTERNATIONAL_STORE ? "List price total" : "Original MRP Total"}</span>
        <span>{formatPrice(rawMrpTotal)}</span>
      </div>
      {itemSavings > 0 && (
        <div className="cart-breakdown-row discount">
          <span>Product Discounts</span>
          <span>-{formatPrice(itemSavings)}</span>
        </div>
      )}
      {appliedCoupon && (
        <div className="cart-breakdown-row discount">
          <span>Coupon ({appliedCoupon.code})</span>
          <span>-{formatPrice(couponDiscount)}</span>
        </div>
      )}
      <div className="cart-breakdown-row">
        <span>{shippingLabel}</span>
        <span>
          {shippingCost === 0
            ? "FREE"
            : formatPrice(shippingCost)}
        </span>
      </div>
    </div>
  );
}
