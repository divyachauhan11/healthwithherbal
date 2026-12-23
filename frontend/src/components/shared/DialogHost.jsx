"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { registerDialogHost } from "@/lib/app-dialog";
import { ConfirmModal } from "@/components/pages/modals/ConfirmModal";

/**
 * Draws the dialogs opened with `confirmDialog` / `alertDialog`
 * (see `lib/app-dialog.js`). Mounted once in the root layout.
 */
export function DialogHost() {
  const [dialog, setDialog] = useState(null);
  useEffect(() => registerDialogHost(setDialog), []);

  if (!dialog) return null;
  const isAlert = dialog.kind === "alert";

  return (
    <ConfirmModal
      isOpen
      title={dialog.title}
      message={dialog.message || ""}
      confirmLabel={dialog.confirmLabel || "Confirm"}
      cancelLabel={dialog.cancelLabel || "Cancel"}
      variant={dialog.variant}
      icon={dialog.icon || (isAlert ? Info : AlertTriangle)}
      showCancel={!isAlert}
      onClose={() => dialog.resolve(false)}
      onConfirm={() => dialog.resolve(true)}
    />
  );
}
