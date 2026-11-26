"use client";
import { ArrowLeft } from "lucide-react";

/**
 * Floating back button shown across storefront pages.
 * @param {{onClick: () => void}} props
 */
export function FloatingHomeButton({ onClick }) {
  return (
    <button
      type="button"
      className="floating-back"
      onClick={onClick}
    >
      <ArrowLeft size={16} /> Back
    </button>
  );
}
