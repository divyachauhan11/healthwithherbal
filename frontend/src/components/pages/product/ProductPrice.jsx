"use client";
import { formatMoney } from "@/lib/money";

/**
 * Product price, original price and saving.
 * @param {{product: {price: number, original: number}}} props
 */
export function ProductPrice({ product }) {
  return (
    <div className="detail-price">
      <strong>{formatMoney(product.price)}</strong>
      <del>{formatMoney(product.original)}</del>
      <span>Save {formatMoney(product.original - product.price)}</span>
    </div>
  );
}
