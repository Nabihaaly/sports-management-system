"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSports } from "@/Context/SportsContext";
import {
  getMyReview,
  getVenueReviews,
  MyReview,
  Rating,
  Review,
  saveReview,
} from "@/services/publicVenues";

const Stars = ({ value }: { value: number }) => (
  <span aria-label={`${value} out of 5`} className="tracking-tight">
    {[1, 2, 3, 4, 5].map((n) => (
      <span key={n} aria-hidden="true" className={n <= value ? "text-ink" : "text-line"}>★</span>
    ))}
  </span>
);

// Reviews for one venue. Everyone can read; a player with a confirmed booking here can write one.
const VenueReviews = ({ venueId, onRatingChange }: { venueId: string; onRatingChange?: (r: Rating) => void }) => {
  const { isLoggedIn, session, setshowsignin } = useSports();
  const isPlayer = isLoggedIn && session?.user.role === "PLAYER";

  const [rating, setRating] = useState<Rating>({ average: 0, count: 0 });
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [mine, setMine] = useState<MyReview | null>(null);

  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getVenueReviews(venueId);
      setRating(data.rating);
      setReviews(data.reviews);
      onRatingChange?.(data.rating);
    } catch {
      /* leave the section empty */
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueId]);

  useEffect(() => {
    load();
  }, [load]);

  // The player's own review (and whether they are allowed to review)
  useEffect(() => {
    if (!isPlayer) {
      setMine(null);
      return;
    }
    getMyReview(venueId)
      .then((m) => {
        setMine(m);
        if (m.review) {
          setStars(m.review.rating);
          setComment(m.review.comment ?? "");
        }
      })
      .catch(() => setMine(null));
  }, [isPlayer, venueId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stars < 1) return void toast.error("Pick a star rating first");
    setSaving(true);
    try {
      const review = await saveReview(venueId, { rating: stars, comment: comment.trim() || undefined });
      setMine({ review, canReview: true });
      toast.success("Thanks — your review is saved");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your review");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="reviews" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Reviews</p>
          <h2 className="section-title mt-1">What players say</h2>
        </div>
        {rating.count > 0 && (
          <p className="text-sm text-muted">
            <span className="font-heading text-2xl font-black text-ink">{rating.average.toFixed(1)}</span> / 5 ·{" "}
            {rating.count} review{rating.count === 1 ? "" : "s"}
          </p>
        )}
      </div>

      {/* Write / edit */}
      <div className="mt-4">
        {!isLoggedIn ? (
          <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
            Played here?{" "}
            <button type="button" onClick={() => setshowsignin(true)} className="font-semibold text-ink underline underline-offset-4">
              Log in
            </button>{" "}
            to leave a review.
          </p>
        ) : isPlayer && mine?.canReview ? (
          <form onSubmit={submit} className="card space-y-4">
            <p className="font-semibold text-ink">{mine.review ? "Update your review" : "Rate this venue"}</p>
            <div role="radiogroup" aria-label="Star rating" className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={stars === n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  onClick={() => setStars(n)}
                  disabled={saving}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border text-lg transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    n <= stars ? "border-ink bg-ink text-lime" : "border-line bg-white text-muted hover:border-ink"
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="review-comment" className="label">Comment (optional)</label>
              <textarea
                id="review-comment"
                rows={3}
                maxLength={500}
                disabled={saving}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How were the court, lights and staff?"
                className="input"
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : mine.review ? "Update review" : "Post review"}
            </button>
          </form>
        ) : isPlayer && mine ? (
          <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
            You can review this venue after a confirmed booking here.
          </p>
        ) : null}
      </div>

      {/* List */}
      {loading ? (
        <div className="mt-4 h-24 animate-pulse rounded-3xl bg-mist" />
      ) : reviews.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No reviews yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="card">
              <div className="flex items-center gap-3">
                {r.author.profilePicture ? (
                  <img src={r.author.profilePicture} alt="" className="h-9 w-9 rounded-full object-cover" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest font-heading font-black uppercase text-lime">
                    {r.author.name.charAt(0)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{r.author.name}</p>
                  <p className="text-xs text-muted">
                    {new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <Stars value={r.rating} />
              </div>
              {r.comment && <p className="mt-3 text-sm text-ink">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default VenueReviews;
