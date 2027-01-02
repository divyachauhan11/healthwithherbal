import { Download, Eye, FileText, Printer, Truck } from "lucide-react";
import { RowActionsMenu } from "../row-actions";
import { canEditShipment, hasShipmentDetails } from "./order-shipment";

/**
 * Row menu for an order: view details, add or edit the shipment details,
 * download or print the invoice.
 * @param {{order: Object, onView: (order: Object) => void, onShipment: (order: Object) => void}} props
 */
export function OrderRowActions({ order, onView, onInvoice, onShipment }) {
  return (
    <RowActionsMenu
      extraActions={[
        { label: "View details", icon: Eye, onClick: () => onView(order) },
        ...(canEditShipment(order)
          ? [{ label: hasShipmentDetails(order) ? "Edit tracking" : "Add tracking", icon: Truck, onClick: () => onShipment(order) }]
          : []),
        { label: "View invoice", icon: FileText, onClick: () => onInvoice(order) },
        { label: "Download invoice (PDF)", icon: Download, onClick: () => onInvoice(order, { autoDownload: true }) },
        { label: "Print invoice", icon: Printer, onClick: () => onInvoice(order, { autoPrint: true }) },
      ]}
    />
  );
}
