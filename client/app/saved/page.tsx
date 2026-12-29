"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import FavoriteButton from "@/Components/FavoriteButton";
import RatingBadge from "@/Components/RatingBadge";
import RequireRole from "@/Components/RequireRole";
import { useFavorites } from "@/lib/useFavorites";
import { listVenues, VenueSummary } from "@/services/publicVenues";

// Venues the player saved. Only venues that are still listed (approved + active) show up.
function SavedContent() {
  const { ids, ready } = useFavorites();
  const [venues, setVenues] = useState<VenueSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    listVenues()
      .then((data) => setVenues(Array.isArray(data) ? data : []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  // newest saved first
  const order = [...ids];
  const saved = venues
    .filter((v) => ids.has(v.id))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  if (loading || !ready) {
    return (
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-3xl bg-mist" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="mt-8 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
        Could not load your saved venues right now. Please try again in a moment.
      </p>
    );
  }

  if (saved.length === 0) {
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-line p-10 text-center">
        <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
          No saved venues yet
        </p>
        <p className="mt-2 text-sm text-muted">
          Tap the heart on any venue to keep it here for next time.
        </p>
        <Link href="/venues" className="btn-primary mt-5">Browse venues</Link>
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {saved.map((v) => {
        const from = v.services.length ? Math.min(...v.services.map((s) => s.fromPricePKR)) : null;
        return (
          <article key={v.id} className="overflow-hidden rounded-3xl border border-line bg-sand">
            <div className="relative">
              <Link href={`/venue/${v.id}`} className="group relative block aspect-[16/10] overflow-hidden bg-forest">
                {v.images?.[0] && (
                  <img
                    src={v.images[0]}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-coal/70 via-transparent to-transparent" />
                <RatingBadge rating={v.rating} className="absolute right-16 top-4" />
                <p className="eyebrow absolute bottom-4 left-5 text-white/85">{v.city}</p>
              </Link>
              <FavoriteButton venueId={v.id} className="absolute right-4 top-4" />
            </div>
            <div className="p-5">
              <Link href={`/venue/${v.id}`} className="hover:underline">
                <h2 className="font-heading text-2xl font-black uppercase leading-[0.95] tracking-tight text-ink">
                  {v.venueName}
                </h2>
              </Link>
              <p className="mt-1.5 text-sm text-muted">{v.address}</p>
              <p className="mt-3 text-sm text-ink">
                {v.sports.join(" · ")}
                {from !== null && ` · from Rs ${from.toLocaleString()}`}
              </p>
              <Link href={`/venue/${v.id}`} className="btn-accent mt-4 px-4 py-2 text-xs">Book a court</Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default function SavedPage() {
  return (
    <RequireRole role="PLAYER">
      <div className="page">
        <div className="max-w-2xl space-y-2">
          <p className="eyebrow">Your list</p>
          <h1 className="page-title">Saved venues</h1>
          <p className="text-muted">The places you like to play, all in one spot.</p>
        </div>
        <SavedContent />
      </div>
    </RequireRole>
  );
}
