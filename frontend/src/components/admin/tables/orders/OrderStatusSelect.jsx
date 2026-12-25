"use client";

import { useState } from "react";
import { ORDER_STATUSES } from "@/constants/statuses";
import { classStatus } from "../../global/admin-utils";

/**
 * Status dropdown that changes an order's fulfilment status, including
 * "returned" and "refunded". The chosen status is shown while it is saved;
 * if the change is refused the dropdown goes back to the order's status.
 * @param {{order: Object, onStatusChange: (order: Object, status: string) => Promise<unknown>|void}} props
 */
export function OrderStatusSelect({ order, onStatusChange }) {
  const [saving, setSaving] = useState(null);
  const status = saving ?? order.status;

  const change = async (next) => {
    if (next === order.status) return;
    setSaving(next);
    try {
      await onStatusChange(order, next);
    } finally {
      setSaving(null);
    }
  };

  return (
    <select
      className={`status-select ${classStatus(status)}`}
      value={status}
      disabled={saving !== null}
      onChange={(event) => change(event.target.value)}
      aria-label={`Update order ${order.orderNumber} status`}
    >
      {ORDER_STATUSES.map((option) => (
        <option value={option} key={option}>
          {option}
        </option>
      ))}
    </select>
  );
}
