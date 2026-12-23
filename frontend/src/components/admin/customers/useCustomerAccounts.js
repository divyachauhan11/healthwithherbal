"use client";

import { useState } from "react";
import { setAdminCustomerActive } from "@/lib/admin-api";
import { alertDialog, confirmDialog } from "@/lib/app-dialog";

/**
 * Owns the customers page actions: the customer shown in the details dialog and
 * suspending/reactivating accounts (suspending asks for confirmation first).
 * @param {{token: string, onRefresh?: () => void}} options
 * @returns {{selectedCustomer: object|null, setSelectedCustomer: Function, updateCustomerStatus: (customer: object) => Promise<void>}}
 */
export function useCustomerAccounts({ token, onRefresh }) {
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const updateCustomerStatus = async (customer) => {
    const isActive = customer.isActive === false;
    if (
      !isActive &&
      !(await confirmDialog({
        title: `Suspend ${customer.name || customer.email}?`,
        message: "They will no longer be able to sign in.",
        confirmLabel: "Suspend",
        variant: "danger",
      }))
    ) return;

    try {
      await setAdminCustomerActive(customer.email, isActive, token);
      onRefresh?.();
    } catch (error) {
      await alertDialog({
        title: "Account not updated",
        message: error.message || "Could not update the customer account.",
      });
    }
  };

  return { selectedCustomer, setSelectedCustomer, updateCustomerStatus };
}
