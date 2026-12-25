"use client";
import { Star } from "lucide-react";
import { ReviewStars } from "./ReviewStars";
import { ratingBreakdown } from "./review-utils";

/**
 * Rating overview: the average, the number of reviews and how many reviews
 * gave each star value. Choosing a row shows only the reviews of that rating.
 * @param {object} props
 * @param {Array<object>} props.reviews
 * @param {number} props.rating Average rating.
 * @param {number} props.reviewsCount
 * @param {number|null} props.starFilter Star value being shown, if any.
 * @param {(stars: number|null) => void} props.onStarFilter
 */
export function ReviewSummary({ reviews, rating, reviewsCount, starFilter, onStarFilter }) {
  const breakdown = ratingBreakdown(reviews);
  return (
    <aside className="review-summary" aria-label="Rating summary">
      <div className="review-summary-score">
        <strong>{rating.toFixed(1)}</strong>
        <ReviewStars value={rating} size={20} />
        <span>
          Based on {reviewsCount} {reviewsCount === 1 ? "review" : "reviews"}
        </span>
      </div>
      <ul className="review-bars">
        {breakdown.map(({ stars, count, percent }) => (
          <li key={stars}>
            <button
              type="button"
              className={starFilter === stars ? "review-bar is-active" : "review-bar"}
              onClick={() => onStarFilter(starFilter === stars ? null : stars)}
              disabled={count === 0}
              aria-pressed={starFilter === stars}
              aria-label={`${stars} star: ${count} ${count === 1 ? "review" : "reviews"}`}
            >
              <span className="review-bar-label">
                {stars} <Star size={12} fill="currentColor" aria-hidden="true" />
              </span>
              <span className="review-bar-track">
                <span className="review-bar-fill" style={{ width: `${percent}%` }} />
              </span>
              <span className="review-bar-count">{count}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="review-summary-note">
        Reviews are written by customers after their order is delivered.
      </p>
    </aside>
  );
}
