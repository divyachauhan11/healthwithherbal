"use client";
import { Leaf, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { deliveryChargeCopy } from "@/lib/delivery-charge";
import { TrustStripItem } from "./TrustStripItem";

/**
 * Home strip of store promises (delivery, guarantee, sourcing, packing).
 * @param {{shippingOptions?: object[]}} props Delivery options of the store, for the delivery charge.
 */
export function TrustStrip({ shippingOptions }) {
  return (
    <section className="trust-strip">
      <div className="page-width">
        <TrustStripItem icon={<Truck />} title="Delivery across India" caption={deliveryChargeCopy(shippingOptions).strip} />
        <TrustStripItem icon={<ShieldCheck />} title="30-day guarantee" caption="Love it or return it" />
        <TrustStripItem icon={<Leaf />} title="Authentic & natural" caption="Carefully sourced" />
        <TrustStripItem icon={<PackageCheck />} title="Securely packed" caption="With earth-kind materials" />
      </div>
    </section>
  );
}
