"use client";
import { Clock3, Truck } from "lucide-react";
import { DELIVERY_CHARGE } from "@/components/pages/cart/cart-utils";
import { DELIVERY_COPY, IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * Delivery and dispatch notes on the product page.
 */
export function ProductDeliveryNotes() {
  return (
    <div className="delivery-notes">
      <span>
        <Truck />
        <p>
          <strong>{DELIVERY_COPY.productTitle}</strong>
          <small>
            {IS_INTERNATIONAL_STORE
              ? "10–25 business days · Priority Shipping available at checkout"
              : `Flat ₹${DELIVERY_CHARGE} delivery charge per order`}
          </small>
        </p>
      </span>
      <span>
        <Clock3 />
        <p>
          <strong>{IS_INTERNATIONAL_STORE ? "Dispatched within 2–3 working days" : "Dispatches in 24–48 hours"}</strong>
          <small>Tracked from our door to yours</small>
        </p>
      </span>
    </div>
  );
}
