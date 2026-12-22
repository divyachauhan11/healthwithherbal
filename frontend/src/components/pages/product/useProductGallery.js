"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getGalleryImages } from "./product-utils";

/**
 * Owns the product gallery's displayed image, reset to the first image
 * when a different product is opened.
 * @param {object|null} product
 * @returns {{galleryImages: string[], displayedImage: string, setDisplayedImage: Function}}
 */
export function useProductGallery(product) {
  const galleryImages = useMemo(() => getGalleryImages(product), [product]);

  const [displayedImage, setDisplayedImage] = useState(
    () => galleryImages[0] || product?.image || "",
  );

  // Start from the first photo when another product is opened. A background
  // update of the same product keeps the photo being looked at, unless that
  // photo was removed.
  const productId = product?._id || product?.id;
  const shownProductId = useRef(productId);
  useEffect(() => {
    const first = galleryImages[0] || product?.image || "";
    if (shownProductId.current !== productId) {
      shownProductId.current = productId;
      setDisplayedImage(first);
      return;
    }
    setDisplayedImage((current) => (current && galleryImages.includes(current) ? current : first));
    // `product.image` only matters as the fallback of an empty gallery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryImages, productId]);

  return { galleryImages, displayedImage, setDisplayedImage };
}
