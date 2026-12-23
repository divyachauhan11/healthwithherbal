"use client";

/**
 * Stack of badge labels over the top-left corner of a product card image.
 * @param {object} props
 * @param {string[]} props.badges
 */
export function ProductCardBadges({ badges }) {
  return (
    <div className="product-badge-group">
      {badges.map((b, idx) => (
        <span key={idx} className="product-badge">
          {b}
        </span>
      ))}
    </div>
  );
}
