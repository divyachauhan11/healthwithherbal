"use client";
import { useEffect, useState } from "react";
import { fetchOrderDetails } from "@/lib/api";
import { subscribeToOrderStatusUpdates } from "@/lib/order-status-sync";
import { ORDER_STATUSES } from "@/constants/statuses";

/** How often (ms) the order is re-read from the API while its page is visible. */
const ORDER_REFRESH_INTERVAL_MS = 15000;

/**
 * Keeps an order's status current while it is on screen: one immediate
 * refresh, a re-read every {@link ORDER_REFRESH_INTERVAL_MS} while the tab is
 * visible (and as soon as it becomes visible again), and status changes the
 * admin portal broadcasts from another tab. All of it is torn down when the
 * order number / id changes or the page unmounts.
 *
 * @param {object|null} rawOrder Order resolved by `useOrderSource`.
 * @returns {{displayOrder: object|null, currentStatus: string}} The order
 *   merged with the latest live data, and its lower-cased status
 *   (`"placed"` when unknown).
 */
export function useLiveOrder(rawOrder) {
  const [liveOrderData, setLiveOrderData] = useState(null);

  const displayOrder =
    liveOrderData && rawOrder ? { ...rawOrder, ...liveOrderData } : rawOrder;

  const currentStatus = (displayOrder?.status || ORDER_STATUSES[0]).toLowerCase();

  useEffect(() => {
    const targetOrderNumber = rawOrder?.orderNumber;
    const targetOrderId = rawOrder?._id;
    const identifier = targetOrderNumber || targetOrderId;
    if (!identifier) return;

    let isMounted = true;

    const refresh = () =>
      fetchOrderDetails(identifier)
        .then((fresh) => {
          if (isMounted && fresh?.status) {
            setLiveOrderData((prev) => ({ ...(prev || {}), ...fresh }));
          }
        })
        .catch((error) => {
          // The next refresh retries; the page shows the last known order meanwhile.
          if (isMounted) console.warn("Could not refresh the order status:", error.message);
        });

    // 1. Immediate refresh, then periodic re-reads while the tab is visible
    refresh();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const intervalId = setInterval(refreshWhenVisible, ORDER_REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    // 2. Apply status changes the admin portal broadcasts from another tab
    const unsubscribeStatusUpdates = subscribeToOrderStatusUpdates(({ id, status }) => {
      if (
        isMounted &&
        status &&
        (id === targetOrderId ||
          id === targetOrderNumber ||
          id === displayOrder?.orderNumber ||
          id === displayOrder?._id)
      ) {
        setLiveOrderData((prev) => ({
          ...(prev || {}),
          status,
          updatedAt: new Date().toISOString(),
        }));
      }
    });

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      unsubscribeStatusUpdates();
    };
    // Restart only when the order identity changes; the cross-tab matcher keeps
    // the `displayOrder` of the render that started this subscription.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawOrder?.orderNumber, rawOrder?._id]);

  return { displayOrder, currentStatus };
}
