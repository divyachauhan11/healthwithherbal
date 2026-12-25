"use client";
import { useEffect, useMemo, useState } from "react";
import { MessageSquareText } from "lucide-react";
import { SectionHeading } from "@/components/pages/shared/primitives";
import { ProductReviewCard } from "./ProductReviewCard";
import { ReviewSummary } from "./ReviewSummary";
import { REVIEW_SORTS, REVIEWS_PAGE_SIZE, reviewStars, sortReviews } from "./review-utils";

/**
 * "Customer Reviews & Ratings" section: rating summary with a star
 * breakdown beside the reviews (sortable, filterable by stars, shown a few
 * at a time), or an empty state inviting the first review.
 * @param {object} props
 * @param {object} props.product
 * @param {Array<object>} props.reviews The product's reviews.
 * @param {number} props.rating Average rating.
 * @param {number} props.reviewsCount
 */
export function ProductReviewsSection({ product, reviews, rating, reviewsCount }) {
  const [sort, setSort] = useState("newest");
  const [starFilter, setStarFilter] = useState(null);
  const [shown, setShown] = useState(REVIEWS_PAGE_SIZE);
  const productId = product._id || product.id;

  // A different product starts from the default view.
  useEffect(() => {
    setSort("newest");
    setStarFilter(null);
    setShown(REVIEWS_PAGE_SIZE);
  }, [productId]);

  const visible = useMemo(() => {
    const matching = starFilter ? reviews.filter((review) => reviewStars(review) === starFilter) : reviews;
    return sortReviews(matching, sort);
  }, [reviews, sort, starFilter]);

  return (
    <section className="product-reviews-section">
      <SectionHeading
        eyebrow="Real feedback"
        title="Customer Reviews & Ratings"
        copy="Authentic experiences from customers who used this herbal remedy."
      />

      {reviews.length > 0 ? (
        <div className="reviews-layout">
          <ReviewSummary
            reviews={reviews}
            rating={rating}
            reviewsCount={Math.max(reviewsCount, reviews.length)}
            starFilter={starFilter}
            onStarFilter={(stars) => {
              setStarFilter(stars);
              setShown(REVIEWS_PAGE_SIZE);
            }}
          />
          <div className="reviews-list">
            <div className="reviews-toolbar">
              <span aria-live="polite">
                {starFilter
                  ? `${visible.length} ${visible.length === 1 ? "review" : "reviews"} with ${starFilter} ${starFilter === 1 ? "star" : "stars"}`
                  : `${visible.length} ${visible.length === 1 ? "review" : "reviews"}`}
                {starFilter && (
                  <button type="button" className="reviews-clear" onClick={() => setStarFilter(null)}>
                    Show all
                  </button>
                )}
              </span>
              <label className="reviews-sort">
                <span>Sort by</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  {REVIEW_SORTS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="reviews-cards-grid">
              {visible.slice(0, shown).map((review, index) => (
                <ProductReviewCard key={review._id || index} review={review} />
              ))}
            </div>
            {visible.length > shown && (
              <button
                type="button"
                className="reviews-more"
                onClick={() => setShown((count) => count + REVIEWS_PAGE_SIZE)}
              >
                Show more reviews ({visible.length - shown} more)
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="empty-reviews-box">
          <MessageSquareText size={28} aria-hidden="true" />
          <h4>No reviews yet for {product.title}</h4>
          <p>
            Be the first to share your experience. After your order is delivered, you can write a
            review from your order page.
          </p>
        </div>
      )}
    </section>
  );
}
