import { AlertTriangle, Package, TrendingUp, Truck } from "lucide-react";
import { currency } from "../global/admin-utils";

/**
 * Stat cards of the Orders page: total, pending, customers and revenue.
 * @param {{stats: Object, onNavigate?: (page: string) => void}} context
 * @returns {Array<Object>} StatCard props.
 */
export function getOrderStatCards({ allRows = [], onNavigate }) {
  // The Orders page lists only paid/refunded orders. Build every order card
  // from the whole list, so a search does not change the totals.
  const visibleOrders = allRows;
  const orderCount = visibleOrders.length;
  const pendingOrders = visibleOrders.filter((order) =>
    ["placed", "processing"].includes(order.status),
  ).length;
  const customerCount = new Set(
    visibleOrders.map((order) => order.customer?.email?.trim().toLowerCase()).filter(Boolean),
  ).size;
  // A cancelled or refunded order brought in no money.
  const revenue = visibleOrders
    .filter((order) => order.paymentStatus === "paid" && !["cancelled", "refunded"].includes(order.status))
    .reduce((total, order) => total + Number(order.total || 0), 0);

  return [
    {
      id: "orders_all",
      label: "Total orders",
      value: orderCount,
      badge: "Paid / refunded",
      sub: "Orders shown below",
      tone: "forest",
      icon: Truck,
    },
    {
      id: "orders_pending",
      label: "Needs attention",
      value: pendingOrders,
      badge:
        pendingOrders > 0
          ? `${pendingOrders} pending`
          : "All clear",
      pulseAlert: pendingOrders > 0,
      sub:
        pendingOrders > 0
          ? "Awaiting fulfillment"
          : "All orders fulfilled",
      tone: "amber",
      icon: AlertTriangle,
    },
    {
      id: "orders_customers",
      label: "Customers",
      value: customerCount,
      badge: "Paid / refunded",
      sub: "Customers with shown orders",
      tone: "blue",
      icon: Package,
      onClick: onNavigate ? () => onNavigate("Customers") : undefined,
      hint: onNavigate ? "View buyers →" : undefined,
    },
    {
      id: "orders_revenue",
      label: "Revenue",
      value: currency(revenue),
      badge: "Paid",
      sub: "Excludes cancelled and refunded",
      tone: "gold",
      icon: TrendingUp,
    },
  ];
}
