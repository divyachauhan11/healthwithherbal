"use client";
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FadeImage } from "@/components/shared/FadeImage";
import { ProductImageBadges } from "./ProductImageBadges";
import { ProductShareButton } from "./ProductShareButton";
import { ProductThumbnails } from "./ProductThumbnails";

/**
 * Product image gallery: main image with badges and a share button and, when
 * there is more than one image, previous / next arrows and thumbnails (a
 * column beside the photo on wide screens, a row under it on narrow ones). The
 * arrows wrap around; the left / right keys (while the image has focus) and a
 * swipe on touch screens do the same.
 * @param {object} props
 * @param {object} props.product
 * @param {string[]} props.badges Badge labels.
 * @param {string[]} props.galleryImages
 * @param {string} props.displayedImage
 * @param {(image: string) => void} props.onSelectImage
 */
export function ProductGallery({ product, badges, galleryImages, displayedImage, onSelectImage }) {
  const count = galleryImages.length;
  const hasSeveral = count > 1;
  const index = Math.max(0, galleryImages.indexOf(displayedImage));
  const step = (offset) => onSelectImage(galleryImages[(index + offset + count) % count]);

  // Swipe left / right on touch screens.
  const touchStartX = useRef(null);
  const onTouchStart = (event) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event) => {
    if (!hasSeveral || touchStartX.current === null) return;
    const distance = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(distance) > 40) step(distance < 0 ? 1 : -1);
  };

  const onKeyDown = (event) => {
    if (!hasSeveral) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  };

  return (
    <div className={`detail-gallery${hasSeveral ? " has-thumbs" : ""}`}>
      <div
        className="detail-main-image"
        tabIndex={hasSeveral ? 0 : undefined}
        onKeyDown={onKeyDown}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role={hasSeveral ? "group" : undefined}
        aria-roledescription={hasSeveral ? "carousel" : undefined}
        aria-label={hasSeveral ? `${product?.title || "Product"} photos` : undefined}
      >
        <ProductImageBadges badges={badges} />
        <ProductShareButton title={product?.title} />
        {displayedImage || product?.image ? (
          // Keyed by photo, so each one eases in when it is switched to.
          <FadeImage
            key={displayedImage || product.image}
            src={displayedImage || product.image}
            alt={product?.title || "Product image"}
          />
        ) : (
          // A product without photos shows an empty frame, not a broken image.
          <span className="detail-image-empty" aria-hidden="true" />
        )}
        {hasSeveral && (
          <>
            <button
              type="button"
              className="gallery-arrow gallery-arrow-prev"
              onClick={() => step(-1)}
              aria-label="Previous photo"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              className="gallery-arrow gallery-arrow-next"
              onClick={() => step(1)}
              aria-label="Next photo"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>
      {hasSeveral && (
        <ProductThumbnails
          images={galleryImages}
          activeImage={displayedImage}
          productTitle={product?.title}
          onSelect={onSelectImage}
        />
      )}
    </div>
  );
}
