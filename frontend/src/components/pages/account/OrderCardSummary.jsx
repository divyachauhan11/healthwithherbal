import { formatMoney } from "@/lib/money";

/**
 * Price summary of an account order card: subtotal, shipping, discount and total paid.
 * @param {object} props
 * @param {object} props.order Order with `subtotal`, `shipping`, `discount`, `couponCode` and `total`.
 */
export function OrderCardSummary({ order }) {
  return (
    <div className="order-summary-breakdown">
      <div className="summary-row"><span>Subtotal:</span><span>{formatMoney(order.subtotal)}</span></div>
      <div className="summary-row"><span>Shipping:</span><span>{order.shipping === 0 ? "FREE" : `${formatMoney(order.shipping)}`}</span></div>
      {order.discount > 0 && (
        <div className="summary-row discount">
          <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}:</span>
          <span>-{formatMoney(order.discount)}</span>
        </div>
      )}
      <div className="summary-row grand-total"><span>Total Paid:</span><span className="total-highlight">{formatMoney(order.total)}</span></div>
    </div>
  );
}
