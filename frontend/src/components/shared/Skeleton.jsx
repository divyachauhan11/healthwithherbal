"use client";

/**
 * Loading placeholders ("skeletons"): grey shapes with the size and layout
 * of the content they stand in for, so a page keeps its shape while data
 * arrives on a slow connection. The real content fades in over them
 * (`.fade-in`).
 */

/**
 * One shimmering block.
 * @param {{width?: string|number, height?: string|number, radius?: string|number, className?: string}} props
 */
export function SkeletonBlock({ width = "100%", height = 16, radius, className = "" }) {
  return (
    <span
      className={`skeleton-block ${className}`.trim()}
      style={{ display: "block", width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

/** Placeholder with the shape of a storefront product card. */
export function ProductCardSkeleton() {
  return (
    <div className="product-card product-card-skeleton" aria-hidden="true">
      <SkeletonBlock className="product-card-skeleton-image" height="auto" radius={0} />
      <div className="product-card-skeleton-copy">
        <SkeletonBlock width="40%" height={12} />
        <SkeletonBlock width="85%" height={18} />
        <SkeletonBlock width="55%" height={14} />
        <SkeletonBlock width="45%" height={18} />
        <SkeletonBlock height={38} radius={999} />
      </div>
    </div>
  );
}

/**
 * Grid of product card placeholders.
 * @param {{count?: number, className?: string, label?: string}} props
 */
export function ProductGridSkeleton({ count = 8, className = "", label = "Loading products" }) {
  return (
    <div
      className={`products-grid ${className}`.trim()}
      role="status"
      aria-label={label}
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => <ProductCardSkeleton key={index} />)}
    </div>
  );
}

/**
 * Rows shaped like a list of cards with a thumbnail and two lines of text
 * (orders, addresses).
 * @param {{count?: number, label?: string, thumbnail?: boolean}} props
 */
export function CardListSkeleton({ count = 2, label = "Loading", thumbnail = true }) {
  return (
    <div className="card-list-skeleton" role="status" aria-label={label} aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="card-list-skeleton-row" key={index} aria-hidden="true">
          {thumbnail && <SkeletonBlock width={48} height={48} radius={8} />}
          <div className="card-list-skeleton-lines">
            <SkeletonBlock width="55%" height={15} />
            <SkeletonBlock width="35%" height={12} />
          </div>
          <SkeletonBlock width={84} height={26} radius={999} />
        </div>
      ))}
    </div>
  );
}

/** Whole-page placeholder: header bar, a banner and a row of product cards. */
export function PageSkeleton() {
  return (
    <div className="page-skeleton" role="status" aria-label="Loading page" aria-busy="true">
      <div className="page-skeleton-bar" aria-hidden="true">
        <SkeletonBlock width={150} height={34} />
        <SkeletonBlock width="38%" height={38} radius={999} />
        <SkeletonBlock width={110} height={34} />
      </div>
      <div className="page-width page-skeleton-body" aria-hidden="true">
        <SkeletonBlock height={220} radius={14} />
        <SkeletonBlock width="30%" height={26} />
        <div className="products-grid">
          {Array.from({ length: 4 }, (_, index) => <ProductCardSkeleton key={index} />)}
        </div>
      </div>
    </div>
  );
}
