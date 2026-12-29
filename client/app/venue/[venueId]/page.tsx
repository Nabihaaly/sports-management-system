"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import BookingBox from "@/Components/BookingBox";
import PhotoSlider from "@/Components/PhotoSlider";
import Court3DViewer from "@/Components/Court3DViewer";
import RatingBadge from "@/Components/RatingBadge";
import FavoriteButton from "@/Components/FavoriteButton";
import VenueReviews from "@/Components/VenueReviews";
import VibeMatchDrawer from "@/Components/VibeMatchDrawer";
import { useSports } from "@/Context/SportsContext";
import { getVenueDetail, PublicCourt, Rating, VenueDetail } from "@/services/publicVenues";
import type { MatchedPlayer } from "@/services/playerMatching";
import { capitalize, format12h, isISODate } from "@/lib/dates";

const WEEK_ORDER = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

// Public venue page: photos, details, booking box, 3D view of the chosen court, reviews.
// Guests can see everything; booking and reviews ask for login.
const VenuePage = () => {
  const { venueId } = useParams<{ venueId: string }>();
  const params = useSearchParams();
  const { isLoggedIn, session } = useSports();
  const isPlayer = isLoggedIn && session?.user.role === "PLAYER";

  const [venue, setVenue] = useState<VenueDetail | null>(null);
  const [error, setError] = useState("");
  const [court, setCourt] = useState<PublicCourt | null>(null); // court picked in the booking box
  const [rating, setRating] = useState<Rating | null>(null);     // refreshed after a new review

  useEffect(() => {
    getVenueDetail(venueId)
      .then(setVenue)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load this venue"));
  }, [venueId]);

  const share = async () => {
    const url = window.location.origin + `/venue/${venueId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: venue?.venueName, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* user closed the share sheet */
    }
  };

  const handleInvitePlayer = (player: MatchedPlayer) => {
    toast.success(`Invite noted for ${player.displayName}`);
  };

  const paramDate = params.get("date");
  const fromPrice = venue?.courts.length
    ? Math.min(...venue.courts.map((c) => c.pricePerSlotPKR))
    : null;
  const sports = venue ? Array.from(new Set(venue.courts.map((c) => c.sport))) : [];
  const mapsUrl = venue
    ? `${process.env.NEXT_PUBLIC_MAPS_SEARCH_URL}?api=1&query=${encodeURIComponent(
        `${venue.venueName}, ${venue.address}, ${venue.city}`,
      )}`
    : "#";

  // Cheapest court drives the "from" price on the ticket
  const cheapest = venue?.courts.length
    ? venue.courts.reduce((x, y) => (y.pricePerSlotPKR < x.pricePerSlotPKR ? y : x))
    : null;

  return (
    <div className="page pb-28 lg:pb-10">
      <Link href={isPlayer ? "/dashboard" : "/venues"} className="btn-ghost -ml-4">
        ← Back to venues
      </Link>

      {error && (
        <p className="mt-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>
      )}

      {!venue && !error && (
        <div className="mt-4 grid gap-6 lg:grid-cols-[1.45fr_1fr]" aria-busy="true">
          <div className="aspect-[16/10] animate-pulse rounded-3xl bg-mist" />
          <div className="space-y-4">
            <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-mist" />
            <div className="h-40 animate-pulse rounded-3xl bg-mist" />
          </div>
        </div>
      )}

      {venue && (
        <>
          {/* Photos + venue facts */}
          <div className="mt-4 grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-start">
            <PhotoSlider images={venue.images} name={venue.venueName} />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="eyebrow">{venue.city}</p>
                <a href="#reviews" aria-label="See reviews">
                  <RatingBadge rating={rating ?? venue.rating} />
                </a>
              </div>
              <h1 className="page-title mt-2">{venue.venueName}</h1>
              <p className="mt-2 text-muted">{venue.address}, {venue.city}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                {sports.map((s) => (
                  <span key={s} className="chip-active">{s}</span>
                ))}
                <span className="chip">Size: {venue.sizeOfVenue}</span>
              </div>

              {/* Price "ticket" */}
              {cheapest && fromPrice !== null && (
                <div className="mt-5 overflow-hidden rounded-3xl bg-forest text-white">
                  <div className="flex items-end justify-between gap-4 px-5 pt-5">
                    <div>
                      <p className="eyebrow text-white/60">Play from</p>
                      <p className="mt-1 font-heading text-4xl font-black leading-none">
                        Rs {fromPrice.toLocaleString()}
                        <span className="font-body text-sm font-medium text-white/60"> / slot</span>
                      </p>
                      {cheapest.discountPercent > 0 && cheapest.usualPricePKR && (
                        <p className="mt-1.5 text-sm text-white/60">
                          Usually <span className="line-through">Rs {cheapest.usualPricePKR.toLocaleString()}</span>
                        </p>
                      )}
                    </div>
                    {venue.maxDiscountPercent > 0 && (
                      <p className="shrink-0 -rotate-6 rounded-2xl border-2 border-dashed border-lime px-3 py-2 text-center font-heading font-black uppercase leading-none text-lime">
                        <span className="block text-[10px] tracking-widest">Save up to</span>
                        <span className="block text-2xl">{venue.maxDiscountPercent}%</span>
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-dashed border-white/20 px-5 py-4">
                    <p className="text-xs text-white/70">
                      {venue.courts.length} court{venue.courts.length === 1 ? "" : "s"} · {sports.length} sport
                      {sports.length === 1 ? "" : "s"}
                    </p>
                    <a href="#book" className="btn-accent px-4 py-2">See free slots</a>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <FavoriteButton venueId={venue.id} variant="pill" />
                <button type="button" onClick={share} className="btn-outline">Share</button>
                <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn-outline">Directions</a>
                {venue.contactPhone && (
                  <a href={`tel:${venue.contactPhone.replace(/[^\d+]/g, "")}`} className="btn-outline">
                    Call {venue.contactPhone}
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Booking: steps on the left, running summary on the right */}
          <div className="mt-12">
            <BookingBox
              courts={venue.courts}
              initialSport={params.get("sport") ?? undefined}
              initialDate={isISODate(paramDate) ? paramDate : undefined}
              onCourtChange={setCourt}
            />

            {isPlayer && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line/60 pt-4 sm:flex-nowrap">
                <div className="min-w-0">
                  <p className="font-heading text-xl font-black uppercase leading-tight tracking-tight text-ink sm:text-2xl">
                    Want players who make your vibe check? <span aria-hidden="true">✔︎</span>
                  </p>
                  <p className="mt-1 text-sm font-semibold text-muted sm:text-base">
                    Find the top best players for a greater experience
                  </p>
                </div>
                <VibeMatchDrawer
                  variant="inline"
                  courtId={court?.id}
                  courtName={court?.courtName}
                  sport={court?.sport ?? params.get("sport") ?? sports[0]}
                  onInvitePlayer={handleInvitePlayer}
                />
              </div>
            )}
          </div>

          <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:items-start">
            {/* Details of the court chosen above */}
            <div className="min-w-0 space-y-10">
              {court && (
                <section>
                  <p className="eyebrow">The court</p>
                  <h2 className="section-title mt-1">{court.courtName}</h2>

                  {court.images.length > 0 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                      {court.images.map((img, i) => (
                        <a key={img} href={img} target="_blank" rel="noreferrer" className="shrink-0">
                          <img
                            src={img}
                            alt={`${court.courtName} photo ${i + 1}`}
                            className="h-36 w-56 rounded-2xl object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  {court.description && <p className="mt-3 text-ink">{court.description}</p>}

                  <dl className="mt-4 grid grid-cols-2 gap-3">
                    {[
                      ["Type", capitalize(court.courtType)],
                      ["Max players", String(court.maxPlayers)],
                      ["Slot length", `${court.bookingDurationMinutes} min`],
                      ["Hours", `${format12h(court.openingTime)} – ${format12h(court.closingTime)}`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-mist/60 px-4 py-3">
                        <dt className="eyebrow">{label}</dt>
                        <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {WEEK_ORDER.map((d) => (
                      <span
                        key={d}
                        className={court.openDays.includes(d) ? "chip" : "chip opacity-40 line-through"}
                      >
                        {capitalize(d).slice(0, 3)}
                      </span>
                    ))}
                  </div>

                  {court.model3dUrl && (
                    <div className="mt-6">
                      <p className="eyebrow">3D view</p>
                      <p className="mt-1 text-sm text-muted">Drag to look around the court before you book.</p>
                      <div className="mt-3">
                        <Court3DViewer key={court.id} src={court.model3dUrl} alt={`3D view of ${court.courtName}`} />
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>

            <div className="min-w-0 space-y-10">
              {venue.description && (
                <section>
                  <p className="eyebrow">About</p>
                  <h2 className="section-title mt-1">The venue</h2>
                  <p className="mt-3 text-ink">{venue.description}</p>
                </section>
              )}

              <VenueReviews venueId={venue.id} onRatingChange={setRating} />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default function Page() {
  return (
    <Suspense fallback={<div className="page"><div className="h-96 animate-pulse rounded-3xl bg-mist" /></div>}>
      <VenuePage />
    </Suspense>
  );
}