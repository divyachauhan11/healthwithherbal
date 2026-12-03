import Image from "next/image";

/**
 * Full-bleed decorative hero background rendered via `next/image` with priority preloading.
 * @param {object} props
 * @param {string} props.src Public path to the banner image.
 * @param {string} [props.className] CSS class controlling object positioning and stacking.
 * @param {string} [props.sizes] Responsive sizes attribute (defaults to `"100vw"`).
 */
export function HeroBannerImage({ src, className = "", sizes = "100vw" }) {
  return (
    <Image
      src={src}
      alt=""
      fill
      priority
      sizes={sizes}
      aria-hidden="true"
      className={className}
    />
  );
}
