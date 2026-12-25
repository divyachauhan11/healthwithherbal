"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";

/** How long "Link copied" stays up. */
const COPIED_MS = 1800;

/**
 * Round share button over the product photo. Opens the device's share sheet
 * where there is one; elsewhere it copies the product link and says so for a
 * moment. Renders nothing extra when neither is possible.
 * @param {object} props
 * @param {string} [props.title] Product title, passed to the share sheet.
 */
export function ProductShareButton({ title = "" }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, url: window.location.href });
        return;
      }
      await copyLink();
    } catch (error) {
      // Closing the share sheet is not a failure; anything else falls back to copying.
      if (error?.name === "AbortError") return;
      try {
        await copyLink();
      } catch {
        // No share sheet and no clipboard (an insecure page): nothing to do.
      }
    }
  };

  return (
    <>
      <button
        type="button"
        className={`product-share${copied ? " is-copied" : ""}`}
        onClick={share}
        aria-label="Share this product"
        title="Share"
      >
        {copied ? <Check size={18} /> : <Share2 size={18} />}
      </button>
      <span className="product-share-note" role="status">
        {copied ? "Link copied" : ""}
      </span>
    </>
  );
}
