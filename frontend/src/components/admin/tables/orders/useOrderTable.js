import { useCallback, useMemo, useRef, useState } from "react";
import { ORDER_STATUSES } from "@/constants/statuses";
import { updateAdminOrderStatus } from "@/lib/admin-api";
import { alertDialog, confirmDialog } from "@/lib/app-dialog";
import { publishOrderStatusUpdate } from "@/lib/order-status-sync";
import { getOrderColumns } from "./order-columns";

/**
 * Owns the orders table state: the order shown in the details view and the
 * status update (which also notifies open storefront tabs).
 * @param {{compact: boolean, onStatus?: () => void}} options `onStatus` runs after a successful status change.
 * @returns {{columns: Array<Object>, selectedOrder: Object|null, closeOrderDetails: () => void}}
 */
export function useOrderTable({ compact, onStatus }) {
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  // The columns are memoised, so reach the latest `onStatus` through a ref.
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  const updateStatus = async (order, status) => {
    // A refund also changes the payment record, so make sure it is intended.
    if (
      status === ORDER_STATUSES[6] &&
      !(await confirmDialog({
        title: `Mark order ${order.orderNumber} as refunded?`,
        message: "Its payment will be recorded as refunded on the Payments page.",
        confirmLabel: "Mark as refunded",
        variant: "warning",
      }))
    ) return;
    try {
      await updateAdminOrderStatus(order._id, status);
      // Update open storefront tabs and customer windows immediately.
      publishOrderStatusUpdate(order._id, status);
      // Wait for the reloaded rows so the dropdown never shows the old status.
      await onStatusRef.current?.();
    } catch (error) {
      await alertDialog({
        title: "Order status not changed",
        message: error.message || "Could not update the order status.",
      });
    }
  };
  const closeOrderDetails = useCallback(() => setSelectedOrder(null), []);
  const closeInvoice = useCallback(() => setSelectedInvoice(null), []);

  // Columns are only rebuilt when `compact` changes; the status handler reads
  // the current `onStatus` through `onStatusRef`.
  const columns = useMemo(
    () => getOrderColumns({
      compact,
      onView: setSelectedOrder,
      onInvoice: (order, options = {}) => setSelectedInvoice({ order, ...options }),
      onStatusChange: updateStatus,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [compact],
  );

  return {
    columns,
    selectedOrder,
    selectedInvoice,
    closeOrderDetails,
    closeInvoice,
  };
}
