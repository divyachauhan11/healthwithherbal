"use client";
import { useEffect, useState } from "react";
import { fetchOrderDetails } from "@/lib/api";
import { clearStoredCart, getLastOrder, saveLastOrder, saveOrderReceipt } from "@/lib/session";
import { orderIdentifierFromPath } from "./order-utils";

/**
 * How many times the order is read while PayU has not settled the payment:
 * about five and a half minutes in all. Each read makes the API ask PayU
 * again, so a UPI or net-banking payment the bank confirms late still turns
 * into an order while the shopper is looking at the page.
 */
const PAYMENT_CONFIRMATION_ATTEMPTS = 40;
/** The first reads follow each other quickly… */
const PAYMENT_CONFIRMATION_QUICK_ATTEMPTS = 10;
const PAYMENT_CONFIRMATION_RETRY_MS = 3000;
/** …and the later ones leave PayU more time. */
const PAYMENT_CONFIRMATION_SLOW_RETRY_MS = 10000;

const PAYU_RESULTS = ["success", "failed", "pending"];

/**
 * The PayU return described by the current URL
 * (`/order-confirmation?payment=…&order=…&receipt=…`). The receipt is saved
 * for later order reads and removed from the address bar.
 * @returns {{identifier: string, result: "success"|"failed"|"pending"}|null}
 */
function readPayuReturn() {
  const url = new URL(window.location.href);
  const identifier = url.searchParams.get("order");
  const result = url.searchParams.get("payment");
  if (!identifier || !PAYU_RESULTS.includes(result)) return null;
  const receipt = url.searchParams.get("receipt");
  if (receipt) {
    saveOrderReceipt(identifier, receipt);
    url.searchParams.delete("receipt");
    window.history.replaceState(window.history.state, "", url);
  }
  return { identifier, result };
}

/** Payment result shown for an order returned by the API. */
const paymentResultOf = (order) =>
  order.paymentStatus === "paid" ? "success" : order.paymentStatus === "failed" ? "failed" : "pending";

/**
 * Resolves which order the confirmation / order details page shows. After the
 * `order` prop it owns three sources:
 * - confirmation mode: the PayU return (`?order=…&payment=…`), re-read until
 *   PayU settles the payment; the stored cart is cleared once it is paid;
 * - detail mode without an `order` prop: the order number in the URL;
 * - confirmation mode without an `order` prop: the last order saved in this browser.
 *
 * @param {object} options
 * @param {object|null} [options.order] Order handed over by the storefront.
 * @param {boolean} options.detailMode True on `/account/orders/:orderId`.
 * @returns {{rawOrder: object|null, loadingDetail: boolean, paymentResult: ""|"success"|"failed"|"pending", returnedOrderNumber: string}}
 *   The resolved order (before live updates), whether the detail fetch is in
 *   flight, the PayU payment result ("" when not returning from PayU) and the
 *   order number PayU returned with ("" otherwise).
 */
export function useOrderSource({ order, detailMode }) {
  const [cachedOrder, setCachedOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [paymentResult, setPaymentResult] = useState("");
  const [returnedOrderNumber, setReturnedOrderNumber] = useState("");

  useEffect(() => {
    if (detailMode || typeof window === "undefined") return;
    const payuReturn = readPayuReturn();
    if (!payuReturn) return;
    const { identifier, result } = payuReturn;
    setReturnedOrderNumber(identifier);
    setPaymentResult(result === "failed" ? "failed" : "pending");

    let active = true;
    let retryTimer = null;
    let attempt = 0;

    const showOrder = (fresh) => {
      setCachedOrder(fresh);
      setPaymentResult(paymentResultOf(fresh));
      if (fresh.paymentStatus === "paid") {
        window.setTimeout(() => window.dispatchEvent(new Event("hwh-payment-order-complete")), 0);
        try {
          clearStoredCart();
        } catch {}
      }
      try {
        saveLastOrder(fresh);
      } catch {}
    };

    // A failed payment has no order on the server: show the attempt saved
    // before leaving for PayU, marked as failed.
    const showFailedAttempt = () => {
      try {
        const saved = getLastOrder();
        if (saved?.orderNumber !== identifier) return;
        const failedAttempt = { ...saved, status: "cancelled", paymentStatus: "failed" };
        setCachedOrder(failedAttempt);
        saveLastOrder(failedAttempt);
      } catch {}
    };

    // PayU can confirm a payment a little after sending the shopper back, so
    // while the result is not final the order is re-read a few times.
    const load = () => {
      attempt += 1;
      fetchOrderDetails(identifier)
        .then((fresh) => {
          if (!active) return;
          if (fresh) showOrder(fresh);
          return fresh?.paymentStatus;
        })
        .catch((error) => {
          if (!active) return;
          if (attempt === 1) console.warn("Could not load the PayU order result yet:", error.message);
          if (result === "failed") showFailedAttempt();
        })
        .then((paymentStatus) => {
          const settled = paymentStatus === "paid" || paymentStatus === "failed" || result === "failed";
          if (active && !settled && attempt < PAYMENT_CONFIRMATION_ATTEMPTS) {
            retryTimer = window.setTimeout(
              load,
              attempt < PAYMENT_CONFIRMATION_QUICK_ATTEMPTS
                ? PAYMENT_CONFIRMATION_RETRY_MS
                : PAYMENT_CONFIRMATION_SLOW_RETRY_MS,
            );
          }
        });
    };
    load();

    return () => {
      active = false;
      window.clearTimeout(retryTimer);
    };
  }, [detailMode]);

  useEffect(() => {
    if (!detailMode || order || typeof window === "undefined") return;
    const identifier = orderIdentifierFromPath(-1);
    if (!identifier) return;
    let active = true;
    setLoadingDetail(true);
    fetchOrderDetails(identifier)
      .then((fresh) => {
        if (active) setCachedOrder(fresh);
      })
      .catch((error) => {
        if (active) console.error("Could not load order details:", error);
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [detailMode, order]);

  useEffect(() => {
    if (!detailMode && !order && typeof window !== "undefined") {
      try {
        const saved = getLastOrder();
        // On a PayU return only the order named in the URL may be shown, not
        // whichever order this browser saved last.
        const expected = readPayuReturn()?.identifier;
        if (saved && (!expected || saved.orderNumber === expected)) {
          setCachedOrder((current) => current || saved);
        }
      } catch {}
    }
  }, [order, detailMode]);

  return {
    rawOrder: order || cachedOrder || null,
    loadingDetail,
    paymentResult,
    returnedOrderNumber,
  };
}
