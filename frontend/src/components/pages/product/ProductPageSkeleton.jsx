"use client";

/** Placeholder with the product page's layout, shown while a product loads. */
export function ProductPageSkeleton() {
  return (
    <div className="product-detail product-skeleton" aria-label="Loading product">
      <div className="skeleton-block product-skeleton-image" />
      <div className="product-skeleton-copy">
        <div className="skeleton-block" style={{ width: "30%", height: 16 }} />
        <div className="skeleton-block" style={{ width: "80%", height: 44 }} />
        <div className="skeleton-block" style={{ width: "45%", height: 18 }} />
        <div className="skeleton-block" style={{ width: "35%", height: 30 }} />
        <div className="skeleton-block" style={{ width: "100%", height: 90 }} />
        <div className="skeleton-block" style={{ width: "100%", height: 50 }} />
      </div>
    </div>
  );
}
