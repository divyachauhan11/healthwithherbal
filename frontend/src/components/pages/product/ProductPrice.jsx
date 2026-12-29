"use client";
import { money } from "@/lib/money";

/**
 * Product price, original price and saving.
 * @param {{product: {price: number, original: number}}} props
 */
export function ProductPrice({ product }) {
  return (
    <div className="detail-price">
      <strong>{money(product.price)}</strong>
      <del>{money(product.original)}</del>
      <span>Save {money(product.original - product.price)}</span>
    </div>
  );
}
