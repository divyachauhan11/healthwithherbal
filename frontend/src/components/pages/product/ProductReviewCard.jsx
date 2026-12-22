"use client";
import { BadgeCheck } from "lucide-react";
import { ReviewStars } from "./ReviewStars";
import { formatReviewDate } from "./product-utils";

/**
 * Customer review: reviewer, date, rating, title and comment.
 * @param {object} props
 * @param {object} props.review
 */
export function ProductReviewCard({ review: rev }) {
  const name = rev.reviewerName || rev.userName || "Verified Buyer";
  return (
    <article className="review-card-item">
      <header className="review-card-author">
        <span className="reviewer-avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
        <div className="review-card-who">
          <strong>{name}</strong>
          <small><BadgeCheck size={13} aria-hidden="true" /> Verified buyer</small>
        </div>
        {rev.createdAt && (
          <time className="review-date" dateTime={new Date(rev.createdAt).toISOString()}>
            {formatReviewDate(rev.createdAt)}
          </time>
        )}
      </header>
      <ReviewStars value={rev.rating || 5} />
      {rev.title && <h4 className="review-card-title">{rev.title}</h4>}
      {rev.comment && <p className="review-card-comment">{rev.comment}</p>}
    </article>
  );
}
