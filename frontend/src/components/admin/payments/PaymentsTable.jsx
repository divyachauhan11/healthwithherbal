import { Eye } from "lucide-react";
import { DataTable, RowActionsMenu } from "@/components/admin/tables";
import { currency, dateLabel } from "@/components/admin/global/admin-utils";
import { PaymentStatusSelect } from "./PaymentStatusSelect";
import { getCustomerDisplayName } from "./payment-utils";
import { STORE_CURRENCY } from "@/lib/store-market";

/**
 * Status of the order a payment belongs to. A payment whose checkout never
 * produced an order (still pending, or failed) says so instead.
 * @param {{payment: object}} props
 */
function PaymentOrderStatus({ payment }) {
  const status = String(payment.order?.status || "").toLowerCase();
  if (!status) return <small>No order created</small>;
  return <small className={`payment-order-status ${status}`}>Order {status}</small>;
}

/**
 * Paginated payments table and a "View" row action. Payment statuses are
 * read-only here: they come from PayU and from the order (marking an order
 * "refunded" on the Orders page marks its payment refunded).
 * @param {{
 *   rows: Array<object>, hasPayments: boolean, onView: (payment: object) => void
 * }} props `hasPayments` selects the empty-state copy.
 */
export function PaymentsTable({ rows, hasPayments, onView }) {
  const columns = [
    { key: "payment", label: "Payment", render: (payment) => <><strong>{String(payment._id || "").slice(-8).toUpperCase() || "—"}</strong><small>{payment.gatewayTxnId || "No transaction reference"}</small></> },
    { key: "orderNumber", label: "Order", sortable: true, render: (payment) => <><strong>#{payment.orderNumber || "—"}</strong><PaymentOrderStatus payment={payment} /></> },
    { key: "customer", label: "Customer", render: (payment) => <><strong>{getCustomerDisplayName(payment.customer)}</strong><small>{payment.customer?.email || "—"}</small></> },
    { key: "method", label: "Method", render: (payment) => <><strong>{String(payment.method || "—").replaceAll("_", " ")}</strong><small>{payment.gateway || "—"}</small></> },
    { key: "status", label: "Status", render: (payment) => <PaymentStatusSelect payment={payment} /> },
    { key: "amount", label: "Amount", sortable: true, render: (payment) => <strong>{currency(payment.amount, payment.currency || STORE_CURRENCY)}</strong> },
    { key: "createdAt", label: "Date", sortable: true, render: (payment) => dateLabel(payment.createdAt) },
    { key: "actions", label: "Actions", render: (payment) => <RowActionsMenu extraActions={[{ label: "View", icon: Eye, onClick: () => onView(payment) }]} /> },
  ];

  return (
    <div className="payments-table-wrap">
      <DataTable
        data={rows}
        columns={columns}
        rowKey="_id"
        pageSize={10}
        tableClassName="payments-table"
        emptyMessage={hasPayments ? "No payments match this filter." : "Payment records will appear here when orders are placed."}
      />
    </div>
  );
}
