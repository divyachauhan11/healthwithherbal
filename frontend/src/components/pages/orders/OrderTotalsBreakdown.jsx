import { formatMoney } from "@/lib/money";

/**
 * Subtotal, shipping, coupon discount and grand total of an order.
 * @param {object} props
 * @param {object} props.order Order with `subtotal`, `shipping`, `discount`, `couponCode` and `total`.
 */
export function OrderTotalsBreakdown({ order }) {
  return (
    <div className="order-totals-breakdown">
      <div className="totals-line">
        <span>Subtotal</span>
        <strong>
          {formatMoney(order.subtotal)}
        </strong>
      </div>
      <div className="totals-line">
        <span>Shipping Fee</span>
        <strong>
          {order.shipping === 0
            ? "FREE"
            : formatMoney(order.shipping)}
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
          <strong>-{formatMoney(order.discount)}</strong>
        </div>
      )}
      <div className="totals-line grand-total">
        <span>Total Amount</span>
        <span className="grand-total-amount">
          {formatMoney(order.total)}
        </span>
      </div>
    </div>
  );
}
