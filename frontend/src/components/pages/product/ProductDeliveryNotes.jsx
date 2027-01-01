"use client";
import { Clock3, Truck } from "lucide-react";
import { deliveryChargeCopy } from "@/lib/delivery-charge";
import { DELIVERY_COPY, IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * Delivery and dispatch notes on the product page.
 * @param {{shippingOptions?: object[]}} props Delivery options of the store, for the delivery charge.
 */
export function ProductDeliveryNotes({ shippingOptions }) {
  return (
    <div className="delivery-notes">
      <span>
        <Truck />
        <p>
          <strong>{DELIVERY_COPY.productTitle}</strong>
          <small>
            {IS_INTERNATIONAL_STORE
              ? "10–25 business days · Priority Shipping available at checkout"
              : deliveryChargeCopy(shippingOptions).product}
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
