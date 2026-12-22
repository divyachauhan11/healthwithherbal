"use client";
import { Star } from "lucide-react";

/**
 * Five stars, filled up to the (rounded) rating.
 * @param {{value: number|string, size?: number}} props
 */
export function ReviewStars({ value, size = 16 }) {
  const rating = Math.min(5, Math.max(0, Number(value) || 0));
  const filled = Math.round(rating);
  return (
    <span className="review-stars" role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={star <= filled ? "is-filled" : ""}
          fill={star <= filled ? "currentColor" : "none"}
          strokeWidth={1.6}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
