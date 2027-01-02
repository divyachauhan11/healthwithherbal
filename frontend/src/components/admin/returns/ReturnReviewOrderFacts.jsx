import { dateLabel } from "@/components/admin/global/admin-utils";
import { formatShipment } from "@/components/admin/tables/orders/order-shipment";
import { getOrderCouponLabel, getOrderCustomerName, getOrderPaymentStatusLabel } from "./returns-utils";

/**
 * Key facts of the order linked to a request (number, dates, contact, payment, coupon, shipment).
 * @param {{request: object, order: object}} props
 */
export function ReturnReviewOrderFacts({ request, order }) {
  const orderCustomer = getOrderCustomerName(order, request);

  return (
    <div className="return-review-order-grid">
      <article><span>Order number</span><strong>#{order.orderNumber || request.orderNumber}</strong></article>
      <article><span>Placed</span><strong>{dateLabel(order.createdAt)}</strong></article>
      <article><span>Customer</span><strong>{orderCustomer}</strong><small>{order.customer?.email || order.guestEmail || request.customer?.email || "—"}</small></article>
      <article><span>Phone</span><strong>{order.shippingAddress?.phone || order.customer?.phone || "—"}</strong></article>
      <article><span>Payment method</span><strong>{order.paymentMethod === "payu" ? "PayU" : "—"}</strong></article>
      <article><span>Payment status</span><strong>{getOrderPaymentStatusLabel(order, request.payments)}</strong></article>
      <article><span>Coupon applied</span><strong className="is-verbatim">{getOrderCouponLabel(order)}</strong></article>
      <article><span>Shipment</span><strong className="is-verbatim">{formatShipment(order, "Not added yet")}</strong></article>
    </div>
  );
}
