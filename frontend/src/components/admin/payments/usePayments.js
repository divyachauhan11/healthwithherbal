"use client";

import { useMemo, useState } from "react";
import { PAYMENT_STATUSES } from "@/constants/statuses";
import { countPayments, countPaymentsWithStatus } from "./payment-utils";

/**
 * Owns the payment list, filters and selected payment details.
 * @param {{rows: Array<object>}} options
 */
export function usePayments({ rows }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const counts = useMemo(() => countPayments(rows), [rows]);
  const failedCount = countPaymentsWithStatus(rows, PAYMENT_STATUSES[3]);
  const filteredRows = rows.filter((payment) => statusFilter === "all" || payment.status === statusFilter);

  return {
    statusFilter,
    setStatusFilter,
    selected,
    setSelected,
    counts,
    failedCount,
    filteredRows,
  };
}
