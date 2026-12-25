"use client";

import { useEffect } from "react";
import { alertDialog } from "@/lib/app-dialog";
import { downloadInvoicePdf } from "./downloadInvoicePdf";
import { InvoiceCustomerDetails } from "./InvoiceCustomerDetails";
import { InvoiceFooter } from "./InvoiceFooter";
import { InvoiceHeading } from "./InvoiceHeading";
import { InvoiceItemsSection } from "./InvoiceItemsSection";
import { InvoiceLoadingState } from "./InvoiceLoadingState";
import { InvoiceNotFoundState } from "./InvoiceNotFoundState";
import { InvoiceOrderDetails } from "./InvoiceOrderDetails";
import { InvoiceToolbar } from "./InvoiceToolbar";
import { getInvoiceNumber } from "./invoice-utils";
import { useInvoiceOrder } from "./useInvoiceOrder";

/** Shared invoice view for customer pages and admin order actions. */
export function OrderInvoicePage({ order, navigate, autoPrint = false, autoDownload = false, onOutputComplete }) {
  const { loadedOrder, loading, error } = useInvoiceOrder(order);

  useEffect(() => {
    if (!autoPrint || loading || !loadedOrder) return undefined;
    const finishPrint = () => onOutputComplete?.();
    window.addEventListener("afterprint", finishPrint, { once: true });
    const timer = window.setTimeout(() => window.print(), 300);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", finishPrint);
    };
  }, [autoPrint, loadedOrder, loading, onOutputComplete]);

  useEffect(() => {
    if (!autoDownload || loading || !loadedOrder) return undefined;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        await downloadInvoicePdf(
          document.querySelector(".invoice-preview-modal .invoice-print"),
          getInvoiceNumber(loadedOrder),
        );
        if (active) onOutputComplete?.();
      } catch (downloadError) {
        if (active) {
          await alertDialog({
            title: "Invoice not downloaded",
            message: downloadError.message || "Could not create the invoice PDF.",
          });
          onOutputComplete?.();
        }
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [autoDownload, loadedOrder, loading, onOutputComplete]);

  if (loading) return <InvoiceLoadingState />;
  if (!loadedOrder) {
    return (
      <InvoiceNotFoundState
        message={error || "Order not found."}
        onBack={() => navigate("account", { tab: "orders" })}
      />
    );
  }

  return (
    <main className="invoice-page page-width">
      <InvoiceToolbar
        onBack={() => navigate("order-details", { orderId: loadedOrder.orderNumber || loadedOrder._id })}
      />
      <article className="invoice-paper invoice-print">
        <InvoiceHeading invoiceNumber={getInvoiceNumber(loadedOrder)} />
        <section className="invoice-info-grid">
          <InvoiceCustomerDetails order={loadedOrder} />
          <InvoiceOrderDetails order={loadedOrder} />
        </section>
        <InvoiceItemsSection order={loadedOrder} />
        <InvoiceFooter />
      </article>
    </main>
  );
}
