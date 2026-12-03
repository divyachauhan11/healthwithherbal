"use client";
import { HeroBannerImage } from "./HeroBannerImage";

/**
 * Catalogue page heading (`.shop-heading`): eyebrow, title, copy and a count.
 * @param {object} props
 * @param {string} props.eyebrow
 * @param {string} props.title
 * @param {string} props.copy
 * @param {string} [props.bannerSrc] Optional full-bleed background image URL.
 * @param {React.ReactNode} props.children Count label, e.g. `{n} products`.
 */
export function CatalogHeading({ eyebrow, title, copy, bannerSrc, children }) {
  return (
    <div className="shop-heading">
      {bannerSrc && (
        <div className="shop-heading-bg" aria-hidden="true">
          <HeroBannerImage src={bannerSrc} className="shop-heading-bg-img" />
        </div>
      )}
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      <div className="shop-count">{children}</div>
    </div>
  );
}
