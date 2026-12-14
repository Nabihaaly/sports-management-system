"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import TournamentPaymentCard from "@/Components/TournamentPaymentCard";
import {
  getMyTournamentOffers,
  markTournamentNotificationsSeen,
  PlayerOfferStatus,
  PlayerTournamentOffer,
} from "@/services/Tournaments";

const STATUS_LABEL: Record<PlayerOfferStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted – pay now",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
};

const STATUS_BADGE: Record<PlayerOfferStatus, string> = {
  PENDING: "badge-warning",
  ACCEPTED: "badge-warning",
  CONFIRMED: "badge-success",
  REJECTED: "badge-danger",
  EXPIRED: "badge-danger",
};

const FILTERS: ("ALL" | PlayerOfferStatus)[] = [
  "ALL",
  "PENDING",
  "ACCEPTED",
  "CONFIRMED",
  "REJECTED",
  "EXPIRED",
];

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-PK", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-PK") : "";

export default function MyTournamentOffersPage() {
  const [offers, setOffers] = useState<PlayerTournamentOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"ALL" | PlayerOfferStatus>("ALL");

  const loadOffers = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError("");
      const result = await getMyTournamentOffers();
      setOffers(result.offers || []);

      // Seeing a rejected/expired offer here counts as reading its notice.
      const readIds = (result.offers || [])
        .filter(
          (offer) =>
            offer.displayStatus === "REJECTED" ||
            offer.displayStatus === "EXPIRED"
        )
        .map((offer) => offer.id);

      if (readIds.length > 0) {
        markTournamentNotificationsSeen(readIds).catch(() => {});
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load your offers."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const visible = offers.filter(
    (offer) => filter === "ALL" || offer.displayStatus === filter
  );

  return (
    <div className="min-h-screen bg-cream px-4 py-8 text-ink sm:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Tournaments</p>
            <h1 className="page-title mt-1">My tournament offers</h1>
            <p className="mt-2 text-sm text-muted">
              Track your counter-offers. When an owner accepts, you have 1
              hour to pay.
            </p>
          </div>

          <Link href="/player/tournaments" className="btn-ghost">
            ← Tournament packages
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((key) => {
            const count =
              key === "ALL"
                ? offers.length
                : offers.filter((o) => o.displayStatus === key).length;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={filter === key ? "chip-active" : "chip"}
              >
                {key === "ALL" ? "All" : STATUS_LABEL[key].split(" –")[0]} (
                {count})
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="space-y-4" aria-busy="true">
            <div className="h-40 animate-pulse rounded-3xl bg-mist" />
            <div className="h-40 animate-pulse rounded-3xl bg-mist" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-line bg-white p-5">
            <p className="font-medium text-red-600">{error}</p>
            <button
              type="button"
              onClick={() => loadOffers()}
              className="mt-3 font-semibold text-forest underline"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && visible.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <h2 className="font-heading text-2xl font-black uppercase tracking-tight">
              No offers here
            </h2>
            <p className="mt-2 text-sm text-muted">
              Browse tournament packages and send a counter-offer to get
              started.
            </p>
            <Link
              href="/player/tournaments"
              className="btn-accent mt-5 inline-flex"
            >
              Browse tournaments
            </Link>
          </div>
        )}

        {!loading && !error && visible.length > 0 && (
          <div className="space-y-5">
            {visible.map((offer) => {
              const pkg = offer.tournamentPackage;
              const booking = offer.booking;

              return (
                <section key={offer.id} className="card space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="eyebrow">{pkg?.venueName}</p>
                      <h2 className="mt-1 text-xl font-bold text-ink">
                        {pkg ? (
                          <Link
                            href={`/player/tournaments/${pkg.id}`}
                            className="hover:underline"
                          >
                            {pkg.title}
                          </Link>
                        ) : (
                          "Tournament"
                        )}
                      </h2>
                      {pkg && (
                        <p className="mt-1 text-sm text-muted">
                          {formatDate(pkg.tournamentDate)} · {pkg.courtCount}{" "}
                          court{pkg.courtCount === 1 ? "" : "s"} ·{" "}
                          {pkg.address}
                        </p>
                      )}
                    </div>
                    <span className={STATUS_BADGE[offer.displayStatus]}>
                      {STATUS_LABEL[offer.displayStatus]}
                    </span>
                  </div>

                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    {pkg && (
                      <div className="rounded-2xl border border-line p-3">
                        <p className="eyebrow">Listed package</p>
                        <p className="mt-1 font-semibold">
                          PKR {pkg.pricePKR.toLocaleString("en-PK")}
                        </p>
                        <p className="text-muted">
                          {pkg.startTime} – {pkg.endTime}
                        </p>
                      </div>
                    )}
                    <div className="rounded-2xl border border-forest bg-mist/40 p-3">
                      <p className="eyebrow">Your offer</p>
                      <p className="mt-1 font-semibold">
                        PKR {offer.proposedPricePKR.toLocaleString("en-PK")}
                      </p>
                      <p className="text-muted">
                        {offer.proposedStartTime} – {offer.proposedEndTime}
                      </p>
                    </div>
                  </div>

                  {offer.message && (
                    <p className="text-sm italic text-muted">
                      &ldquo;{offer.message}&rdquo;
                    </p>
                  )}

                  {/* Status-specific details */}
                  {offer.displayStatus === "PENDING" && (
                    <p className="rounded-2xl bg-mist/60 p-3 text-sm">
                      Sent {formatDateTime(offer.createdAt)}. Waiting for the
                      venue owner to respond.
                    </p>
                  )}

                  {offer.displayStatus === "ACCEPTED" &&
                    booking?.status === "PENDING_PAYMENT" &&
                    booking.paymentExpiresAt && (
                      <TournamentPaymentCard
                        bookingId={booking.id}
                        totalPricePKR={
                          booking.totalPricePKR ?? offer.proposedPricePKR
                        }
                        startTime={booking.startTime}
                        endTime={booking.endTime}
                        paymentExpiresAt={booking.paymentExpiresAt}
                        onChange={() => loadOffers(true)}
                      />
                    )}

                  {offer.displayStatus === "CONFIRMED" && booking && (
                    <p className="rounded-2xl bg-mist/60 p-3 text-sm">
                      <span className="font-semibold text-forest">
                        Booked.
                      </span>{" "}
                      Paid PKR{" "}
                      {(booking.totalPricePKR ?? offer.proposedPricePKR).toLocaleString(
                        "en-PK"
                      )}{" "}
                      on {formatDateTime(booking.paidAt)} for{" "}
                      {booking.startTime} – {booking.endTime}.
                    </p>
                  )}

                  {offer.displayStatus === "REJECTED" && (
                    <p className="rounded-2xl bg-danger-soft p-3 text-sm text-danger">
                      Rejected {formatDateTime(offer.respondedAt)}.
                    </p>
                  )}

                  {offer.displayStatus === "EXPIRED" && (
                    <p className="rounded-2xl bg-danger-soft p-3 text-sm text-danger">
                      Accepted {formatDateTime(offer.respondedAt)}, but payment
                      was not made before{" "}
                      {formatDateTime(booking?.paymentExpiresAt ?? null)}. The
                      tournament is no longer reserved for you.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
