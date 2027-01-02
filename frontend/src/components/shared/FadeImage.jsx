"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

// The server has no layout pass; there the plain effect is used (and not run).
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * `<img>` that fades in once it has loaded. While it loads the image is
 * transparent and its container shows the shimmer placeholder (see
 * `.fade-image` in base.css), so a slow connection shows a soft grey frame
 * instead of a half-drawn or missing picture.
 *
 * An image that is already there (served in the page's HTML, or cached) is
 * shown at once, without a fade.
 * @param {import("react").ImgHTMLAttributes<HTMLImageElement>} props Any `<img>` attribute.
 */
export function FadeImage({ src, alt = "", className = "", onLoad, onError, ...rest }) {
  const ref = useRef(null);
  // "shown": no effect; "pending": hidden while loading; "loaded": fading in.
  const [state, setState] = useState("shown");

  useBeforePaint(() => {
    const image = ref.current;
    if (!image || !src) return;
    setState(image.complete && image.naturalWidth > 0 ? "shown" : "pending");
  }, [src]);

  const settle = () => setState((current) => (current === "pending" ? "loaded" : current));

  return (
    <img
      {...rest}
      ref={ref}
      src={src}
      alt={alt}
      className={`fade-image is-${state} ${className}`.trim()}
      onLoad={(event) => {
        settle();
        onLoad?.(event);
      }}
      onError={(event) => {
        settle();
        onError?.(event);
      }}
    />
  );
}
