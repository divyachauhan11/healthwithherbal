import { ORDER_STATUSES } from "@/constants/statuses";
import { formatPaymentMode } from "@/lib/payment-mode";
import { InvoiceInfoCard } from "./InvoiceInfoCard";
import { invoiceDate } from "./invoice-utils";

/**
 * "Order details" card: invoice and order dates, order number, status,
 * payment method, courier and tracking number.
 * @param {object} props
 * @param {object} props.order Invoiced order.
 */
export function InvoiceOrderDetails({ order }) {
  const deliveredAt = order.deliveredAt || (
    order.status === ORDER_STATUSES[3] ? order.updatedAt : null
  );

  return (
    <InvoiceInfoCard title="Order details">
      <dt>Invoice date</dt><dd>{invoiceDate(order.updatedAt || order.createdAt)}</dd>
      <dt>Order number</dt><dd>{order.orderNumber || "—"}</dd>
      <dt>Order date</dt><dd>{invoiceDate(order.createdAt)}</dd>
      <dt>Order status</dt><dd>{String(order.status || ORDER_STATUSES[0]).toUpperCase()}</dd>
      {deliveredAt && <><dt>Delivered date</dt><dd>{invoiceDate(deliveredAt)}</dd></>}
      <dt>Payment method</dt><dd>{formatPaymentMode(order.paymentMode, order.paymentMethod)}</dd>
      {order.courierName && <><dt>Courier</dt><dd>{order.courierName}</dd></>}
      {order.trackingId && <><dt>Tracking number</dt><dd>{order.trackingId}</dd></>}
    </InvoiceInfoCard>
  );
}
