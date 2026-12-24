import { FormModal } from "../../global/FormModal";
import { getShipmentFields, hasShipmentDetails } from "./order-shipment";

/**
 * Form for an order's courier name and tracking number, which the customer
 * sees on their order page. Renders nothing without an order.
 * @param {Object} props
 * @param {Object|null} props.order Order being edited.
 * @param {boolean} props.busy A save is in progress.
 * @param {(values: {courierName: string, trackingId: string, markShipped?: boolean}) => void} props.onSave
 * @param {() => void} props.onClose
 */
export function OrderShipmentModal({ order, busy, onSave, onClose }) {
  if (!order) return null;

  return (
    <FormModal
      isOpen
      fields={getShipmentFields(order)}
      initial={order}
      title={`${hasShipmentDetails(order) ? "Edit" : "Add"} shipment details`}
      subtitle={`Order #${order.orderNumber}`}
      submitLabel="Save shipment details"
      maxWidth="560px"
      className="order-shipment-modal"
      busy={busy}
      onSave={onSave}
      onClose={onClose}
    />
  );
}
