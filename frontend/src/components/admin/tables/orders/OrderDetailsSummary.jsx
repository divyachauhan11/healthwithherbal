import { classStatus } from "../../global/admin-utils";
import { OrderSummaryTile } from "./OrderSummaryTile";
import { formatPaymentMethod, getPaymentStatusLabel } from "./order-utils";
import { canEditShipment, hasShipmentDetails } from "./order-shipment";

/**
 * Status, payment and shipment overview tiles of an order. The shipment tile
 * has a button to add or change the courier and tracking number.
 * @param {{order: Object, onEditShipment?: (order: Object) => void}} props
 */
export function OrderDetailsSummary({ order, onEditShipment }) {
  return (
    <div className="order-detail-summary-grid">
      <OrderSummaryTile label="Order status" valueClassName={`order-detail-status ${classStatus(order.status)}`}>{order.status || "—"}</OrderSummaryTile>
      <OrderSummaryTile label="Payment method">{formatPaymentMethod(order)}</OrderSummaryTile>
      <OrderSummaryTile label="Payment status">{getPaymentStatusLabel(order)}</OrderSummaryTile>
      <article className="order-detail-shipment">
        <span>Shipment</span>
        <strong>{order.courierName || "Courier not added"}</strong>
        <small>{order.trackingId ? `Tracking no. ${order.trackingId}` : "No tracking number"}</small>
        {onEditShipment && canEditShipment(order) && (
          <button type="button" onClick={() => onEditShipment(order)}>
            {hasShipmentDetails(order) ? "Edit" : "Add tracking"}
          </button>
        )}
      </article>
    </div>
  );
}
