"use client";
import { Clock3, Truck } from "lucide-react";
import { DELIVERY_CHARGE } from "@/components/pages/cart/cart-utils";

/**
 * Delivery and dispatch notes on the product page.
 */
export function ProductDeliveryNotes() {
  return (
    <div className="delivery-notes">
      <span>
        <Truck />
        <p>
          <strong>Delivery across India</strong>
          <small>Flat ₹{DELIVERY_CHARGE} delivery charge per order</small>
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
