import { DataTable } from "../DataTable";
import { OrderDetailsModal } from "./OrderDetailsModal";
import { OrderShipmentModal } from "./OrderShipmentModal";
import { useOrderTable } from "./useOrderTable";
import { OrderInvoicePage } from "@/components/pages/orders";

/**
 * Orders table with inline status changes, row actions (details, courier and
 * tracking number, invoice download/print) and the order details dialog.
 * @param {Object} props
 * @param {Array<Object>} [props.rows=[]] Orders (the API returns only orders whose payment was collected).
 * @param {boolean} [props.compact=false] Dashboard variant without items, address and actions.
 * @param {() => void} [props.onStatus] Called after an order status changes.
 * @param {number} [props.pageSize=10] Initial rows per page.
 */
export function OrderTable({
  rows = [],
  compact = false,
  onStatus,
  pageSize: initialPageSize = 10,
}) {
  const {
    columns,
    selectedOrder,
    selectedInvoice,
    closeOrderDetails,
    closeInvoice,
    shipmentOrder,
    savingShipment,
    editShipmentFromDetails,
    saveShipment,
    closeShipment,
  } = useOrderTable({ compact, onStatus });

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        pageSize={initialPageSize}
        pageSizeOptions={compact ? [7, 10, 20] : [10, 25, 50]}
        emptyMessage="No orders found yet."
      />
      <OrderDetailsModal order={selectedOrder} onClose={closeOrderDetails} onEditShipment={editShipmentFromDetails} />
      <OrderShipmentModal order={shipmentOrder} busy={savingShipment} onSave={saveShipment} onClose={closeShipment} />
      {selectedInvoice && (
        <div
          className={`order-detail-overlay invoice-preview-overlay${selectedInvoice.autoDownload ? " invoice-output-host" : ""}`}
          onClick={(event) => event.target === event.currentTarget && closeInvoice()}
        >
          <section className="invoice-preview-modal" role="dialog" aria-modal="true" aria-label="Order invoice">
            <OrderInvoicePage
              order={selectedInvoice.order}
              navigate={closeInvoice}
              autoPrint={selectedInvoice.autoPrint}
              autoDownload={selectedInvoice.autoDownload}
              onOutputComplete={closeInvoice}
            />
          </section>
        </div>
      )}
    </>
  );
}
