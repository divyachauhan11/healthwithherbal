"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft } from "lucide-react";

/**
 * Pagination controls for the storefront product results.
 * @param {{page: number, totalPages: number, onPageChange: (page: number) => void}} props
 */
export function ProductPagination({ page, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <nav className="shop-pagination" aria-label="Product pagination">
      <button
        type="button"
        className="shop-pagination-first"
        onClick={() => onPageChange(1)}
        disabled={page === 1}
        aria-label="First page"
      >
        <ChevronsLeft size={20} aria-hidden="true" />
        <span>Page 1</span>
      </button>
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        <ChevronLeft size={20} aria-hidden="true" />
        <span>Previous</span>
      </button>

      <span className="shop-pagination-status" aria-live="polite">
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        className="shop-pagination-next"
        onClick={() => onPageChange(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
      >
        <span>Next</span>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </nav>
  );
}
