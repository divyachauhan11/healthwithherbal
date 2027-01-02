"use client";
import { ChevronDown } from "lucide-react";

/**
 * "Why you'll love it" (open) and "Ingredients & directions" disclosures,
 * with the text the admin entered for this product. A section without text
 * is not shown.
 * @param {object} props
 * @param {{benefits?: string, ingredientsDirections?: string}} props.product
 */
export function ProductDetailsAccordions({ product }) {
  const benefits = String(product?.benefits || "").trim();
  const ingredientsDirections = String(product?.ingredientsDirections || "").trim();
  if (!benefits && !ingredientsDirections) return null;

  return (
    <>
      {benefits && (
        <details open>
          <summary>
            Why you’ll love it <ChevronDown />
          </summary>
          <p className="detail-accordion-text">{benefits}</p>
        </details>
      )}
      {ingredientsDirections && (
        <details>
          <summary>
            Ingredients & directions <ChevronDown />
          </summary>
          <p className="detail-accordion-text">{ingredientsDirections}</p>
        </details>
      )}
    </>
  );
}
