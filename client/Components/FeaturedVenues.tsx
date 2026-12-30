"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RatingBadge from "@/Components/RatingBadge";
import FavoriteButton from "@/Components/FavoriteButton";
import { useSports } from "@/Context/SportsContext";
import { listVenues, VenueSummary } from "@/services/publicVenues";

// Landing preview (Fig 10): a few real approved venues from the backend — no dummy data.
// The full list with filters lives on /venues.
const FeaturedVenues = ({ limit = 4 }: { limit?: number }) => {
  const { setshowsignup } = useSports();
  const [venues, setVenues] = useState<VenueSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    listVenues()
      .then((data) => setVenues(Array.isArray(data) ? data.slice(0, limit) : []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [limit]);

  if (loading) {
    return (
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: limit }, (_, i) => (
          <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-mist" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="mt-8 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
        Could not load venues right now. Please try again in a moment.
      </p>
    );
  }

  if (venues.length === 0) {
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-line p-10 text-center">
        <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
          Venues are being onboarded
        </p>
        <p className="mt-2 text-sm text-muted">
          Own a court?{" "}
          <button
            type="button"
            onClick={() => setshowsignup(true)}
            className="font-semibold text-ink underline underline-offset-4 hover:text-forest"
          >
            Sign up as a venue owner
          </button>{" "}
          and get listed.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {venues.map((v) => {
        const from = v.services.length ? Math.min(...v.services.map((s) => s.fromPricePKR)) : null;
        return (
          <div key={v.id} className="relative transition duration-300 hover:-translate-y-1">
          <Link
            href={`/venue/${v.id}`}
            className="group relative flex aspect-[3/4] w-full flex-col justify-end overflow-hidden rounded-3xl bg-forest p-5 text-white"
          >
            {v.images?.[0] && (
              <img
                src={v.images[0]}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-coal/80 via-coal/20 to-transparent" />
            {v.maxDiscountPercent > 0 && (
              <span className="absolute left-4 top-4 rounded-pill bg-lime px-3 py-1 text-xs font-bold text-coal">
                Up to {v.maxDiscountPercent}% off
              </span>
            )}
            <RatingBadge rating={v.rating} className="absolute right-16 top-4" />
            <div className="relative">
              <p className="eyebrow text-white/80">{v.city}</p>
              <h3 className="mt-1 font-heading text-2xl font-black uppercase leading-[0.95] tracking-tight">
                {v.venueName}
              </h3>
              {/* slides up from the bottom on hover (always visible on touch screens) */}
              <div className="transition duration-300 ease-out md:translate-y-3 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100">
                <p className="mt-2 text-xs text-white/80">
                  {v.sports.slice(0, 3).join(" · ")}
                  {from !== null && ` · from Rs ${from.toLocaleString()}`}
                </p>
                <span className="btn-accent mt-4 px-4 py-2 text-xs">View venue</span>
              </div>
            </div>
          </Link>
          <FavoriteButton venueId={v.id} className="absolute right-4 top-4" />
          </div>
        );
      })}
    </div>
  );
};

export default FeaturedVenues;
