import { Download, Eye, FileText, Printer } from "lucide-react";
import { RowActionsMenu } from "../row-actions";

/**
 * Row menu for an order: view details, download or print the invoice.
 * @param {{order: Object, onView: (order: Object) => void}} props
 */
export function OrderRowActions({ order, onView, onInvoice }) {
  return (
    <RowActionsMenu
      extraActions={[
        { label: "View details", icon: Eye, onClick: () => onView(order) },
        { label: "View invoice", icon: FileText, onClick: () => onInvoice(order) },
        { label: "Download invoice (PDF)", icon: Download, onClick: () => onInvoice(order, { autoDownload: true }) },
        { label: "Print invoice", icon: Printer, onClick: () => onInvoice(order, { autoPrint: true }) },
      ]}
    />
  );
}
