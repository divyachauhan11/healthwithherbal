import { toFixedAmount } from "./order-utils";
import { CURRENCY_SYMBOL, plainMoney } from "@/lib/money";
import { orderShippingName } from "@/lib/store-market";

/**
 * Subtotal, shipping, coupon discount and grand total of an order.
 * @param {object} props
 * @param {object} props.order Order with `subtotal`, `shipping`, `discount`, `couponCode` and `total`.
 */
export function OrderTotalsBreakdown({ order }) {
  const shippingName = orderShippingName(order);
  return (
    <div className="order-totals-breakdown">
      <div className="totals-line">
        <span>Subtotal</span>
        <strong>
          {CURRENCY_SYMBOL}
          {toFixedAmount(order.subtotal)}
        </strong>
      </div>
      <div className="totals-line">
        <span>{shippingName || "Shipping Fee"}</span>
        <strong>
          {order.shipping === 0
            ? "FREE"
            : plainMoney(order.shipping)}
        </strong>
      </div>
      {order.discount > 0 && (
        <div className="totals-line discount">
          <span>
            Discount Applied{" "}
            {order.couponCode
              ? `(${order.couponCode})`
              : ""}
          </span>
          <strong>-{plainMoney(order.discount)}</strong>
        </div>
      )}
      <div className="totals-line grand-total">
        <span>Total Amount</span>
        <span className="grand-total-amount">
          {CURRENCY_SYMBOL}
          {toFixedAmount(order.total)}
        </span>
      </div>
    </div>
  );
}
