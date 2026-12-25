"use client";
import { AppButton } from "@/components/pages/shared/primitives";

/**
 * Message shown on the product page when no product matches the URL.
 * @param {{onBrowse?: () => void}} props `onBrowse` opens the catalogue.
 */
export function ProductNotFound({ onBrowse }) {
  return (
    <>
      <h2>Product not found</h2>
      <p style={{ margin: "12px 0 24px", color: "#666" }}>The requested remedy may have been updated or moved.</p>
      {onBrowse && <AppButton onClick={onBrowse}>Browse all products</AppButton>}
    </>
  );
}
