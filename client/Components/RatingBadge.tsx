import type { Rating } from "@/services/publicVenues";

// "★ 4.5 (12)" — or "New" when a venue has no reviews yet.
const RatingBadge = ({ rating, className = "" }: { rating: Rating; className?: string }) => {
  if (!rating || rating.count === 0) {
    return <span className={`chip ${className}`}>New</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill bg-ink px-2.5 py-1 text-xs font-semibold text-white ${className}`}
      aria-label={`Rated ${rating.average} out of 5 from ${rating.count} review${rating.count === 1 ? "" : "s"}`}
    >
      <span className="text-lime" aria-hidden="true">★</span>
      {rating.average.toFixed(1)}
      <span className="font-normal text-white/70">({rating.count})</span>
    </span>
  );
};

export default RatingBadge;
