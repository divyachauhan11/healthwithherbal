"use client";

/**
 * Badges over the main product image ("Natural care" when there are none).
 * @param {{badges: string[]}} props
 */
export function ProductImageBadges({ badges }) {
  const labels = badges.length > 0 ? badges : ["Natural care"];
  return (
    <div className="product-badge-group product-image-badges">
      {labels.map((label, idx) => (
        <span key={idx} className="product-badge">
          {label}
        </span>
      ))}
    </div>
  );
}
