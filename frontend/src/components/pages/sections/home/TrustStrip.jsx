"use client";
import { Leaf, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { DELIVERY_CHARGE } from "@/components/pages/cart/cart-utils";
import { TrustStripItem } from "./TrustStripItem";
import { DELIVERY_COPY, IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * Home strip of store promises (delivery, guarantee, sourcing, packing).
 */
export function TrustStrip() {
  const deliveryCaption = IS_INTERNATIONAL_STORE
    ? "Free standard shipping on every order"
    : `Flat ₹${DELIVERY_CHARGE} on every order`;
  return (
    <section className="trust-strip">
      <div className="page-width">
        <TrustStripItem icon={<Truck />} title={DELIVERY_COPY.stripTitle} caption={deliveryCaption} />
        <TrustStripItem icon={<ShieldCheck />} title="30-day guarantee" caption="Love it or return it" />
        <TrustStripItem icon={<Leaf />} title="Authentic & natural" caption="Carefully sourced" />
        <TrustStripItem icon={<PackageCheck />} title="Securely packed" caption="With earth-kind materials" />
      </div>
    </section>
  );
}
