"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import RequireRole from "@/Components/RequireRole";
import {
  acceptCounterOffer,
  BookingConflictError,
  ConflictingBooking,
  getOwnerCounterOffers,
  OwnerTournamentOffer,
  rejectCounterOffer,
} from "@/services/Tournaments";

type Filter = "PENDING" | "ACCEPTED" | "ALL";

const statusBadge = (offer: OwnerTournamentOffer) => {
  if (offer.status === "PENDING") {
    return <span className="badge-warning">Pending</span>;
  }
  if (offer.status === "ACCEPTED") {
    return offer.booking?.status === "CONFIRMED" ? (
      <span className="badge-success">Paid</span>
    ) : (
      <span className="badge-warning">Awaiting payment</span>
    );
  }
  if (offer.status === "EXPIRED") {
    return <span className="badge-danger">Payment expired</span>;
  }
  return <span className="badge-danger">Rejected</span>;
};

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString();

const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString() : "";

const Page = () => {
  const [offers, setOffers] = useState<OwnerTournamentOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Conflict dialog: shown when the proposed time overlaps normal bookings
  const [conflict, setConflict] = useState<{
    offer: OwnerTournamentOffer;
    message: string;
    bookings: ConflictingBooking[];
  } | null>(null);

  // Reject confirmation dialog
  const [rejecting, setRejecting] =
    useState<OwnerTournamentOffer | null>(null);

  const loadOffers = async () => {
    try {
      setLoading(true);
      setError("");
      const result = await getOwnerCounterOffers();
      setOffers(result.offers || []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Failed to load counter-offers."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const counts = useMemo(
    () => ({
      PENDING: offers.filter((o) => o.status === "PENDING").length,
      ACCEPTED: offers.filter((o) => o.status === "ACCEPTED").length,
      ALL: offers.length,
    }),
    [offers]
  );

  const visibleOffers = offers.filter(
    (offer) => filter === "ALL" || offer.status === filter
  );

  // overrideBookingIds is only sent after the owner chose "Proceed".
  const handleAccept = async (
    offer: OwnerTournamentOffer,
    overrideBookingIds?: string[]
  ) => {
    try {
      setProcessingId(offer.id);

      const result = await acceptCounterOffer(offer.id, overrideBookingIds);

      setConflict(null);
      toast.success(
        result.message ||
          "Offer accepted. The player has 1 hour to complete payment."
      );
      await loadOffers();
    } catch (e) {
      if (e instanceof BookingConflictError) {
        // Nothing was changed on the server. Ask the owner what to do.
        setConflict({
          offer,
          message: e.message,
          bookings: e.conflicts,
        });
      } else {
        setConflict(null);
        toast.error(
          e instanceof Error ? e.message : "Could not accept this offer."
        );
        await loadOffers();
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (offer: OwnerTournamentOffer) => {
    try {
      setProcessingId(offer.id);
      await rejectCounterOffer(offer.id);
      setRejecting(null);
      toast.success("Counter offer rejected.");
      await loadOffers();
    } catch (e) {
      setRejecting(null);
      toast.error(
        e instanceof Error ? e.message : "Could not reject this offer."
      );
      await loadOffers();
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <RequireRole role="OWNER">
      <div className="page space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Venue management</p>
            <h1 className="page-title mt-1">Counter-offers</h1>
            <p className="mt-2 text-sm text-muted">
              Players&apos; proposed prices and timings for your tournament
              packages. Accepting gives the player 1 hour to pay.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/tournaments" className="btn-ghost">
              ← My tournaments
            </Link>
            <button
              type="button"
              onClick={loadOffers}
              className="btn-outline"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          {(["PENDING", "ACCEPTED", "ALL"] as Filter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={filter === key ? "chip-active" : "chip"}
            >
              {key === "PENDING"
                ? "Pending"
                : key === "ACCEPTED"
                  ? "Accepted"
                  : "All"}{" "}
              ({counts[key]})
            </button>
          ))}
        </div>

        {/* Loading */}
        {loading && (
          <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
            {error}
            <button
              type="button"
              onClick={loadOffers}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && visibleOffers.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
              No counter-offers
            </h2>
            <p className="mt-2 text-sm text-muted">
              {filter === "PENDING"
                ? "There are no offers waiting for your answer."
                : "Nothing to show here yet."}
            </p>
          </div>
        )}

        {/* Offers */}
        {!loading && !error && visibleOffers.length > 0 && (
          <div className="grid gap-5 lg:grid-cols-2">
            {visibleOffers.map((offer) => {
              const pkg = offer.tournamentPackage;
              const isBusy = processingId === offer.id;
              const priceChanged = offer.proposedPricePKR !== pkg.pricePKR;
              const timeChanged =
                offer.proposedStartTime !== pkg.startTime ||
                offer.proposedEndTime !== pkg.endTime;

              return (
                <section key={offer.id} className="card flex flex-col gap-4 p-5">
                  {/* Package */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="eyebrow">{pkg.venueName}</p>
                      <h2 className="mt-1 truncate text-xl font-bold text-ink">
                        {pkg.title}
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        {formatDate(pkg.tournamentDate)} · {pkg.courtCount}{" "}
                        court{pkg.courtCount === 1 ? "" : "s"}
                      </p>
                    </div>
                    {statusBadge(offer)}
                  </div>

                  {/* Player */}
                  <div className="flex items-center gap-3 rounded-2xl bg-mist/60 p-3">
                    {offer.player.profilePicture ? (
                      <img
                        src={offer.player.profilePicture}
                        alt={offer.player.name}
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest font-heading font-black text-white">
                        {offer.player.name?.charAt(0)?.toUpperCase() || "P"}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {offer.player.name}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {[
                          offer.player.email,
                          offer.player.city,
                          offer.player.skillLevel?.toLowerCase(),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>

                  {/* Listed vs proposed */}
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-2xl border border-line p-3">
                      <p className="eyebrow">Your listing</p>
                      <p className="mt-1 font-semibold text-ink">
                        PKR {pkg.pricePKR.toLocaleString()}
                      </p>
                      <p className="text-muted">
                        {pkg.startTime} – {pkg.endTime}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-forest bg-mist/40 p-3">
                      <p className="eyebrow">Player&apos;s offer</p>
                      <p
                        className={`mt-1 font-semibold ${
                          priceChanged ? "text-forest" : "text-ink"
                        }`}
                      >
                        PKR {offer.proposedPricePKR.toLocaleString()}
                      </p>
                      <p className={timeChanged ? "text-forest" : "text-muted"}>
                        {offer.proposedStartTime} – {offer.proposedEndTime}
                      </p>
                    </div>
                  </div>

                  {offer.message && (
                    <p className="rounded-2xl bg-mist/40 p-3 text-sm italic text-ink">
                      &ldquo;{offer.message}&rdquo;
                    </p>
                  )}

                  <p className="text-xs text-muted">
                    Received {formatDateTime(offer.createdAt)}
                    {offer.respondedAt &&
                      ` · Answered ${formatDateTime(offer.respondedAt)}`}
                  </p>

                  {/* Booking info for accepted offers */}
                  {offer.status === "ACCEPTED" && offer.booking && (
                    <p className="rounded-2xl bg-mist/60 p-3 text-sm text-ink">
                      {offer.booking.status === "CONFIRMED"
                        ? `Paid on ${formatDateTime(offer.booking.paidAt)}. The package is booked.`
                        : `Waiting for payment until ${formatDateTime(
                            offer.booking.paymentExpiresAt
                          )}.`}
                    </p>
                  )}

                  {/* Actions */}
                  {offer.status === "PENDING" && (
                    <div className="mt-auto flex gap-2 border-t border-line pt-4">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAccept(offer)}
                        className="btn-accent flex-1"
                      >
                        {isBusy ? "Please wait..." : "Accept"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setRejecting(offer)}
                        className="btn-ghost flex-1"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Conflict dialog */}
      {conflict && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal max-w-lg space-y-4">
            <div>
              <p className="eyebrow">Time slot conflict</p>
              <h2 className="mt-1 text-xl font-bold text-ink">
                Existing booking found
              </h2>
              <p className="mt-2 text-sm text-ink">{conflict.message}</p>
            </div>

            <ul className="max-h-56 space-y-2 overflow-y-auto">
              {conflict.bookings.map((booking) => (
                <li
                  key={booking.id}
                  className="rounded-2xl border border-line bg-white/60 p-3 text-sm"
                >
                  <p className="font-semibold text-ink">
                    {booking.courtName} · {booking.startTime} –{" "}
                    {booking.endTime}
                  </p>
                  <p className="text-xs text-muted">
                    {booking.playerName} ·{" "}
                    {booking.status === "CONFIRMED"
                      ? "Paid booking"
                      : "Booking in progress"}
                    {booking.bookingType === "SPLIT" ? " (split)" : ""}
                  </p>
                </li>
              ))}
            </ul>

            <p className="rounded-2xl bg-danger-soft p-3 text-xs text-danger">
              Proceeding cancels the {conflict.bookings.length} booking
              {conflict.bookings.length === 1 ? "" : "s"} listed above and
              reserves the courts for this tournament.
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={processingId === conflict.offer.id}
                onClick={() => setConflict(null)}
                className="btn-ghost flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === conflict.offer.id}
                onClick={() =>
                  handleAccept(
                    conflict.offer,
                    conflict.bookings.map((booking) => booking.id)
                  )
                }
                className="btn-danger flex-1"
              >
                {processingId === conflict.offer.id
                  ? "Please wait..."
                  : "Proceed"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject confirmation */}
      {rejecting && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal space-y-4">
            <div>
              <p className="eyebrow">Reject offer</p>
              <h2 className="mt-1 text-xl font-bold text-ink">
                Reject {rejecting.player.name}&apos;s offer?
              </h2>
              <p className="mt-2 text-sm text-muted">
                The player will be notified. Your package stays available
                for other offers.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={processingId === rejecting.id}
                onClick={() => setRejecting(null)}
                className="btn-ghost flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === rejecting.id}
                onClick={() => handleReject(rejecting)}
                className="btn-danger flex-1"
              >
                {processingId === rejecting.id ? "Please wait..." : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </RequireRole>
  );
};

export default Page;
