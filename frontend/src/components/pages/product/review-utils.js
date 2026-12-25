/** Star values shown in the rating breakdown, best first. */
export const STAR_LEVELS = [5, 4, 3, 2, 1];

/** Reviews shown before "Show more reviews". */
export const REVIEWS_PAGE_SIZE = 6;

export const REVIEW_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
];

/** A review's rating as a whole number of stars from 1 to 5. */
export const reviewStars = (review) =>
  Math.min(5, Math.max(1, Math.round(Number(review?.rating) || 5)));

/**
 * How many reviews gave each star value, with its share of all reviews.
 * @param {Array<object>} reviews
 * @returns {Array<{stars: number, count: number, percent: number}>}
 */
export function ratingBreakdown(reviews) {
  const total = reviews.length;
  return STAR_LEVELS.map((stars) => {
    const count = reviews.filter((review) => reviewStars(review) === stars).length;
    return { stars, count, percent: total ? Math.round((count / total) * 100) : 0 };
  });
}

const reviewTime = (review) => new Date(review?.createdAt || 0).getTime() || 0;

/**
 * Reviews in the chosen order; ties keep the newest first.
 * @param {Array<object>} reviews
 * @param {"newest"|"highest"|"lowest"} sort
 */
export function sortReviews(reviews, sort) {
  const byNewest = (a, b) => reviewTime(b) - reviewTime(a);
  const list = [...reviews];
  if (sort === "highest") return list.sort((a, b) => reviewStars(b) - reviewStars(a) || byNewest(a, b));
  if (sort === "lowest") return list.sort((a, b) => reviewStars(a) - reviewStars(b) || byNewest(a, b));
  return list.sort(byNewest);
}
