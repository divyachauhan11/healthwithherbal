"use client";
import { Clock3, Truck } from "lucide-react";
import { DELIVERY_PROMISE } from "@/lib/store-market";

/**
 * Delivery and dispatch notes on the product page.
 */
export function ProductDeliveryNotes() {
  return (
    <div className="delivery-notes">
      <span>
        <Truck />
        <p>
          <strong>{DELIVERY_PROMISE.title}</strong>
          <small>{DELIVERY_PROMISE.caption}</small>
        </p>
      </span>
      <span>
        <Clock3 />
        <p>
          <strong>Dispatches in 24–48 hours</strong>
          <small>Tracked from our door to yours</small>
        </p>
      </span>
    </div>
  );
}
