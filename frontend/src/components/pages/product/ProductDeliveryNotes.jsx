"use client";
import { Clock3, Truck } from "lucide-react";
import { deliveryChargeCopy } from "@/lib/delivery-charge";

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
          <strong>Delivery across India</strong>
          <small>{deliveryChargeCopy(shippingOptions).product}</small>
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
