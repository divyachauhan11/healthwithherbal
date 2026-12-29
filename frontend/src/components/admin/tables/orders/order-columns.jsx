import { currency, dateLabel } from "../../global/admin-utils";
import { OrderAddressCell } from "./OrderAddressCell";
import { OrderCustomerCell } from "./OrderCustomerCell";
import { OrderItemsCell } from "./OrderItemsCell";
import { OrderNumberButton } from "./OrderNumberButton";
import { OrderRowActions } from "./OrderRowActions";
import { OrderShipmentCell } from "./OrderShipmentCell";
import { OrderStatusSelect } from "./OrderStatusSelect";
import { compareOrderCustomers, compareOrderTotals } from "./order-utils";
import { STORE_CURRENCY, orderShippingName } from "@/lib/store-market";

function OrderNoteCell({ note }) {
  const text = String(note || "").trim();
  return text
    ? <span className="order-note-cell" title={text}>{text}</span>
    : <span className="order-note-empty">—</span>;
}

/**
 * DataTable column definitions for the orders table.
 * @param {Object} options
 * @param {boolean} options.compact Hide the items, address and actions columns (dashboard widget).
 * @param {(order: Object) => void} options.onView Open the order details view.
 * @param {(order: Object, status: string) => Promise<void>} options.onStatusChange Change an order's status.
 * @param {(order: Object) => void} options.onShipment Open the courier and tracking number form.
 * @returns {Array<Object>}
 */
export function getOrderColumns({ compact, onView, onInvoice, onStatusChange, onShipment }) {
  return [
    {
      key: "orderNumber",
      label: "Order",
      className: "th-order",
      cellClassName: "cell-order",
      sortable: true,
      render: (order) => <OrderNumberButton order={order} onView={onView} />,
    },
    {
      key: "customer",
      label: "Customer",
      className: "th-customer",
      cellClassName: "cell-customer",
      sortable: true,
      sortFn: compareOrderCustomers,
      render: (order) => <OrderCustomerCell order={order} />,
    },
    {
      key: "items",
      label: "Items",
      className: "th-items",
      cellClassName: "cell-items",
      hide: compact,
      render: (order) => <OrderItemsCell items={order.items} />,
    },
    {
      key: "orderNote",
      label: "Order Note",
      className: "th-order-note",
      cellClassName: "cell-order-note",
      hide: compact,
      render: (order) => <OrderNoteCell note={order.orderNote} />,
    },
    {
      key: "address",
      label: "Address",
      className: "th-address",
      cellClassName: "cell-address",
      hide: compact,
      render: (order) => <OrderAddressCell order={order} />,
    },
    {
      key: "total",
      label: "Total",
      className: "th-total",
      cellClassName: "cell-total",
      sortable: true,
      sortFn: compareOrderTotals,
      render: (order) => (
        <>
          <b>{currency(order.total, order.currency || STORE_CURRENCY)}</b>
          {/* International store: which orders must go out by Priority Shipping. */}
          {orderShippingName(order) && (
            <small className={`order-shipping-tag ${order.shippingMethod === "priority" ? "priority" : ""}`}>
              {order.shippingMethod === "priority" ? "Priority" : "Standard"}
            </small>
          )}
        </>
      ),
    },
    {
      key: "status",
      label: "Status",
      className: "th-status",
      cellClassName: "cell-status",
      sortable: true,
      render: (order) => <OrderStatusSelect order={order} onStatusChange={onStatusChange} />,
    },
    {
      key: "shipment",
      label: "Shipment",
      className: "th-shipment",
      cellClassName: "cell-shipment",
      hide: compact,
      render: (order) => <OrderShipmentCell order={order} onEdit={onShipment} />,
    },
    {
      key: "createdAt",
      label: "Date",
      className: "th-date",
      cellClassName: "cell-date muted",
      sortable: true,
      render: (order) => dateLabel(order.createdAt),
    },
    {
      key: "details",
      label: "Actions",
      className: "th-order-details",
      cellClassName: "cell-order-details",
      hide: compact,
      render: (order) => <OrderRowActions order={order} onView={onView} onInvoice={onInvoice} onShipment={onShipment} />,
    },
  ];
}
