import { useCallback, useMemo, useRef, useState } from "react";
import { ORDER_STATUSES } from "@/constants/statuses";
import { updateAdminOrderShipment, updateAdminOrderStatus } from "@/lib/admin-api";
import { alertDialog, confirmDialog } from "@/lib/app-dialog";
import { publishOrderStatusUpdate } from "@/lib/order-status-sync";
import { getOrderColumns } from "./order-columns";
import { hasShipmentDetails, isAwaitingDispatch } from "./order-shipment";

/**
 * Owns the orders table state: the order shown in the details view, the
 * status update (which also notifies open storefront tabs) and the courier
 * and tracking number form.
 * @param {{compact: boolean, onStatus?: () => void}} options `onStatus` runs after a successful status or shipment change.
 * @returns {{
 *   columns: Array<Object>, selectedOrder: Object|null, closeOrderDetails: () => void,
 *   shipmentOrder: Object|null, savingShipment: boolean,
 *   editShipmentFromDetails: (order: Object) => void,
 *   saveShipment: (values: Object) => Promise<void>, closeShipment: () => void,
 * }}
 */
export function useOrderTable({ compact, onStatus }) {
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  // Order whose shipment form is open; `reopenDetails` returns to the details view afterwards.
  const [shipment, setShipment] = useState(null);
  const [savingShipment, setSavingShipment] = useState(false);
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
  const openShipment = useCallback((order) => setShipment({ order, reopenDetails: false }), []);
  // The form replaces the details view while it is open, then brings it back.
  const editShipmentFromDetails = useCallback((order) => {
    setSelectedOrder(null);
    setShipment({ order, reopenDetails: true });
  }, []);
  const closeShipment = () => {
    if (savingShipment) return;
    if (shipment?.reopenDetails) setSelectedOrder(shipment.order);
    setShipment(null);
  };
  const saveShipment = async ({ courierName, trackingId, markShipped }) => {
    if (!shipment || savingShipment) return;
    const { order, reopenDetails } = shipment;
    setSavingShipment(true);
    let updated = order;
    try {
      const result = await updateAdminOrderShipment(order._id, { courierName, trackingId });
      updated = { ...order, ...(result?.item || {}) };
    } catch (error) {
      setSavingShipment(false);
      // The form stays open so the values can be corrected.
      await alertDialog({
        title: "Shipment details not saved",
        message: error.message || "Could not save the courier and tracking number.",
      });
      return;
    }

    // Optionally move a not-yet-dispatched order to "shipped" in the same step.
    let statusError = "";
    if (markShipped && hasShipmentDetails(updated) && isAwaitingDispatch(order)) {
      try {
        await updateAdminOrderStatus(order._id, ORDER_STATUSES[2]);
        publishOrderStatusUpdate(order._id, ORDER_STATUSES[2]);
        updated = { ...updated, status: ORDER_STATUSES[2] };
      } catch (error) {
        statusError = error.message || "Could not update the order status.";
      }
    }
    try {
      await onStatusRef.current?.();
    } finally {
      setSavingShipment(false);
      setShipment(null);
      if (reopenDetails) setSelectedOrder(updated);
    }
    if (statusError) {
      await alertDialog({
        title: "Shipment details saved, status not changed",
        message: statusError,
      });
    }
  };
  const closeInvoice = useCallback(() => setSelectedInvoice(null), []);

  // Columns are only rebuilt when `compact` changes; the status handler reads
  // the current `onStatus` through `onStatusRef`.
  const columns = useMemo(
    () => getOrderColumns({
      compact,
      onView: setSelectedOrder,
      onInvoice: (order, options = {}) => setSelectedInvoice({ order, ...options }),
      onStatusChange: updateStatus,
      onShipment: openShipment,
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
    shipmentOrder: shipment?.order || null,
    savingShipment,
    editShipmentFromDetails,
    saveShipment,
    closeShipment,
  };
}
