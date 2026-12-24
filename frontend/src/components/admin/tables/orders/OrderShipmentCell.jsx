import { Pencil, Plus } from "lucide-react";
import { canEditShipment, hasShipmentDetails } from "./order-shipment";

/**
 * Courier and tracking number of an order in the orders table, with a button
 * to add or change them.
 * @param {{order: Object, onEdit: (order: Object) => void}} props
 */
export function OrderShipmentCell({ order, onEdit }) {
  if (!canEditShipment(order)) return <span className="order-note-empty">—</span>;
  if (!hasShipmentDetails(order)) {
    return (
      <button type="button" className="order-shipment-add" onClick={() => onEdit(order)}>
        <Plus size={13} aria-hidden="true" /> Add tracking
      </button>
    );
  }
  return (
    <div className="order-shipment-cell">
      <span>
        <b>{order.courierName || "Courier not set"}</b>
        <small>{order.trackingId || "No tracking number"}</small>
      </span>
      <button type="button" className="order-shipment-edit" onClick={() => onEdit(order)} aria-label={`Edit shipment details of order ${order.orderNumber}`}>
        <Pencil size={13} aria-hidden="true" />
      </button>
    </div>
  );
}
