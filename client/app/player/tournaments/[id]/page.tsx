
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

import {
  getAvailableTournamentPackage,
  createTournamentCounterOffer,
  PlayerTournamentDetailsResponse,
} from "@/services/Tournaments";
import TournamentPaymentCard from "@/Components/TournamentPaymentCard";
import { todayISO } from "@/lib/dates";

export default function PlayerTournamentDetailsPage() {
  const params = useParams<{ id: string }>();
  const packageId = params.id;
  const [isCounterOfferOpen, setIsCounterOfferOpen] = useState(false);
const [counterPrice, setCounterPrice] = useState("");
const [counterStartTime, setCounterStartTime] = useState("");
const [counterEndTime, setCounterEndTime] = useState("");
const [counterMessage, setCounterMessage] = useState("");

const [submittingOffer, setSubmittingOffer] = useState(false);
const [offerSuccess, setOfferSuccess] = useState("");
const [offerError, setOfferError] = useState("");

  const [data, setData] =
    useState<PlayerTournamentDetailsResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (packageId) {
      fetchTournamentDetails();
    }
  }, [packageId]);

  const openCounterOffer = () => {
  setCounterPrice(String(item.pricePKR));
  setCounterStartTime(item.startTime);
  setCounterEndTime(item.endTime);
  setCounterMessage("");
  setOfferSuccess("");
  setOfferError("");
  setIsCounterOfferOpen(true);
};

const submitCounterOffer = async () => {
  setOfferError("");
  setOfferSuccess("");

  const price = Number(counterPrice);

  if (!Number.isInteger(price) || price <= 0) {
    setOfferError("Enter a valid price.");
    return;
  }

  if (!counterStartTime || !counterEndTime) {
    setOfferError("Please select both start and end times.");
    return;
  }

  if (counterEndTime <= counterStartTime) {
    setOfferError("End time must be later than start time.");
    return;
  }

  setSubmittingOffer(true);

  try {
    const result = await createTournamentCounterOffer(packageId, {
      proposedPricePKR: price,
      proposedStartTime: counterStartTime,
      proposedEndTime: counterEndTime,
      message: counterMessage.trim() || undefined,
    });

    setOfferSuccess(
      result?.message ||
        "Your counter offer has been sent to the venue owner.",
    );

    setIsCounterOfferOpen(false);

    // Reload so the page shows the pending offer.
    await fetchTournamentDetails();
  } catch (error: any) {
    setOfferError(
      error?.message || "Could not send your counter offer.",
    );
  } finally {
    setSubmittingOffer(false);
  }
};

  const fetchTournamentDetails = async () => {
    try {
      // Only show the skeleton on first load; later refreshes are silent.
      if (!data) setLoading(true);
      setError("");

      const result =
        await getAvailableTournamentPackage(packageId);

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load tournament details."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string) => {
    return new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString(
      "en-PK",
      {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);

    return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(
      "en-PK",
      {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-line border-t-forest rounded-full animate-spin mx-auto mb-4" />

          <p className="text-ink font-medium">
            Loading tournament details...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-cream px-4 py-12">
        <div className="max-w-3xl mx-auto bg-white border border-line rounded-3xl p-8 text-center">
          <div className="text-4xl mb-4">🏆</div>

          <h1 className="font-heading text-2xl font-bold text-ink">
            Unable to load tournament
          </h1>

          <p className="text-ink/60 mt-3">
            {error || "Tournament package not found."}
          </p>

          <div className="flex flex-wrap justify-center gap-3 mt-7">
            <button
              onClick={fetchTournamentDetails}
              className="btn-accent"
            >
              Try Again
            </button>

            <Link
              href="/player/tournaments"
              className="btn-outline"
            >
              Back to Tournaments
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const item = data.tournamentPackage;
  const venue = data.venue;
  const courts = data.courts;
  const myOffer = data.myOffer;

  // Past tournaments are closed for new offers (also enforced on the server).
  const isPastTournament = item.tournamentDate.slice(0, 10) < todayISO();

  return (
    <div className="min-h-screen bg-cream text-ink px-4 py-8 sm:px-8">
      <div className="max-w-6xl mx-auto">

        {/* Back Navigation */}
        <Link
          href="/player/tournaments"
          className="inline-flex items-center gap-2 text-sm font-semibold text-forest hover:underline underline-offset-4 mb-8"
        >
          <span>←</span>
          Back to Tournaments
        </Link>

        {/* Tournament Header */}
        <div className="bg-white border border-line rounded-3xl p-6 sm:p-9 mb-7">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
            <div>
              <p className="eyebrow mb-3">
                TOURNAMENT DETAILS
              </p>

              <h1 className="font-heading text-3xl sm:text-4xl font-bold text-ink">
                {item.title}
              </h1>

              <p className="text-ink/60 mt-3">
                {venue?.venueName || "Sports Venue"}
              </p>

              {venue && (
                <p className="text-sm text-ink/50 mt-1">
                  {[venue.address, venue.city]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>

            <span className="chip chip-active self-start">
              Available
            </span>
          </div>

          {item.description && (
            <div className="mt-7 pt-6 border-t border-line">
              <h2 className="font-heading text-lg font-bold mb-2">
                About this tournament
              </h2>

              <p className="text-sm text-ink/70 leading-7 whitespace-pre-line">
                {item.description}
              </p>
            </div>
          )}
        </div>

        {/* Tournament Schedule and Price */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-7">

          <div className="bg-white border border-line rounded-2xl p-5">
            <div className="text-2xl mb-3">📅</div>

            <p className="text-xs text-ink/50">
              Tournament Date
            </p>

            <p className="font-semibold text-ink mt-2">
              {formatDate(item.tournamentDate)}
            </p>
          </div>

          <div className="bg-white border border-line rounded-2xl p-5">
            <div className="text-2xl mb-3">🕒</div>

            <p className="text-xs text-ink/50">
              Tournament Timing
            </p>

            <p className="font-semibold text-ink mt-2">
              {formatTime(item.startTime)} -{" "}
              {formatTime(item.endTime)}
            </p>
          </div>

          <div className="bg-white border border-line rounded-2xl p-5">
            <div className="text-2xl mb-3">🏟️</div>

            <p className="text-xs text-ink/50">
              Courts Included
            </p>

            <p className="font-semibold text-ink mt-2">
              {item.courtCount}{" "}
              {item.courtCount === 1 ? "Court" : "Courts"}
            </p>
          </div>

          <div className="bg-white border border-line rounded-2xl p-5">
            <div className="text-2xl mb-3">💰</div>

            <p className="text-xs text-ink/50">
              Total Package Price
            </p>

            <p className="font-heading text-xl font-bold text-forest mt-2">
              PKR {Number(item.pricePKR).toLocaleString("en-PK")}
            </p>
          </div>
        </div>

        {/* Selected Courts */}
        <div className="bg-white border border-line rounded-3xl p-6 sm:p-8 mb-7">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
            <div>
              <p className="eyebrow mb-2">
                INCLUDED IN PACKAGE
              </p>

              <h2 className="font-heading text-2xl font-bold text-ink">
                Selected Courts
              </h2>

              <p className="text-sm text-ink/60 mt-2">
                These are the actual courts reserved for this tournament.
              </p>
            </div>

            <span className="chip">
              {courts.length} Selected
            </span>
          </div>

          {courts.length === 0 ? (
            <p className="text-sm text-ink/60">
              No court details are available for this package.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {courts.map((court, index) => (
                <div
                  key={court.id}
                  className="border border-line rounded-2xl p-5 bg-cream/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-forest font-semibold">
                        COURT {index + 1}
                      </p>

                      <h3 className="font-heading text-lg font-bold text-ink mt-1">
                        {court.courtName}
                      </h3>
                    </div>

                    <span className="chip">
                      {court.courtType}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-5">
                    <div className="bg-white rounded-xl p-3">
                      <p className="text-xs text-ink/50">
                        Sport
                      </p>

                      <p className="text-sm font-semibold text-ink mt-1">
                        {court.sport}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-3">
                      <p className="text-xs text-ink/50">
                        Maximum Players
                      </p>

                      <p className="text-sm font-semibold text-ink mt-1">
                        {court.maxPlayers}
                      </p>
                    </div>
                  </div>

                  {court.description && (
                    <p className="text-sm text-ink/60 mt-4 leading-relaxed">
                      {court.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tournament Rules */}
        <div className="bg-white border border-line rounded-3xl p-6 sm:p-8 mb-7">
          <p className="eyebrow mb-2">
            PLEASE READ BEFORE BOOKING
          </p>

          <h2 className="font-heading text-2xl font-bold text-ink mb-4">
            Tournament Rules
          </h2>

          <div className="bg-cream/60 rounded-2xl p-5">
            <p className="text-sm text-ink/70 leading-7 whitespace-pre-line">
              {item.rules || "No additional rules provided."}
            </p>
          </div>
        </div>

        {/* Included Facilities */}
        <div className="bg-white border border-line rounded-3xl p-6 sm:p-8 mb-7">
          <h2 className="font-heading text-2xl font-bold text-ink mb-5">
            Package Facilities
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-4 bg-cream/60 rounded-2xl">
              <span className="text-2xl">
                {item.refereeIncluded ? "✓" : "—"}
              </span>

              <div>
                <p className="font-semibold text-sm text-ink">
                  Referee
                </p>

                <p className="text-xs text-ink/50">
                  {item.refereeIncluded ? "Included" : "Not included"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 bg-cream/60 rounded-2xl">
              <span className="text-2xl">
                {item.drinksIncluded ? "✓" : "—"}
              </span>

              <div>
                <p className="font-semibold text-sm text-ink">
                  Drinks
                </p>

                <p className="text-xs text-ink/50">
                  {item.drinksIncluded ? "Included" : "Not included"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 bg-cream/60 rounded-2xl">
              <span className="text-2xl">
                {item.equipmentIncluded ? "✓" : "—"}
              </span>

              <div>
                <p className="font-semibold text-sm text-ink">
                  Equipment
                </p>

                <p className="text-xs text-ink/50">
                  {item.equipmentIncluded ? "Included" : "Not included"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Booking Summary */}
        <div className="bg-forest text-white rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <p className="text-xs font-semibold tracking-widest text-white/60">
                READY TO JOIN?
              </p>

              <h2 className="font-heading text-2xl font-bold mt-2">
                Book This Tournament
              </h2>

              <p className="text-sm text-white/70 mt-2">
                Review the date, timing, courts, and package price before booking.
              </p>
            </div>

            <div className="md:text-right">
              <p className="text-xs text-white/60">
                Total Package Price
              </p>

              <p className="font-heading text-3xl font-bold mt-1">
                PKR {Number(item.pricePKR).toLocaleString("en-PK")}
              </p>

              <p className="text-xs text-white/60 mt-2">
                {formatDate(item.tournamentDate)}
              </p>
            </div>
          </div>

          <div className="mt-7 pt-6 border-t border-white/20 space-y-3">
            {myOffer?.displayStatus === "ACCEPTED" &&
            myOffer.booking?.status === "PENDING_PAYMENT" &&
            myOffer.booking.paymentExpiresAt ? (
              // Owner accepted this player's offer: pay within 1 hour.
              <TournamentPaymentCard
                bookingId={myOffer.booking.id}
                totalPricePKR={
                  myOffer.booking.totalPricePKR ?? myOffer.proposedPricePKR
                }
                startTime={myOffer.booking.startTime}
                endTime={myOffer.booking.endTime}
                paymentExpiresAt={myOffer.booking.paymentExpiresAt}
                onChange={fetchTournamentDetails}
              />
            ) : myOffer?.displayStatus === "CONFIRMED" ? (
              <p className="rounded-xl bg-white/10 px-4 py-3 text-sm">
                <span className="font-bold text-lime">Booked.</span> You paid
                PKR{" "}
                {Number(
                  myOffer.booking?.totalPricePKR ?? myOffer.proposedPricePKR
                ).toLocaleString("en-PK")}{" "}
                for {myOffer.booking?.startTime ?? myOffer.proposedStartTime} –{" "}
                {myOffer.booking?.endTime ?? myOffer.proposedEndTime}. See you
                there!
              </p>
            ) : myOffer?.displayStatus === "PENDING" ? (
              <p className="rounded-xl bg-white/10 px-4 py-3 text-sm">
                Your counter offer of PKR{" "}
                {Number(myOffer.proposedPricePKR).toLocaleString("en-PK")} (
                {myOffer.proposedStartTime} – {myOffer.proposedEndTime}) is
                waiting for the venue owner&apos;s answer.
              </p>
            ) : (
              <>
                {myOffer?.displayStatus === "REJECTED" && (
                  <p className="text-sm text-white/70">
                    Your previous offer was rejected. You can send a new one.
                  </p>
                )}
                {myOffer?.displayStatus === "EXPIRED" && (
                  <p className="text-sm text-white/70">
                    Your previous offer expired because payment was not made
                    within 1 hour. You can send a new one.
                  </p>
                )}

                <button
                  type="button"
                  onClick={openCounterOffer}
                  disabled={isPastTournament}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-lime text-ink font-bold hover:opacity-90 transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Make Counter Offer
                </button>

                {isPastTournament && (
                  <p className="text-sm text-white/70">
                    This tournament date has passed. Offers are closed.
                  </p>
                )}

                <p className="text-xs text-white/60">
                  Propose your price and timing. If the owner accepts, you
                  will have 1 hour to pay and confirm the booking.
                </p>
              </>
            )}

            {offerSuccess && (
              <p className="text-sm text-green-300">{offerSuccess}</p>
            )}

            {offerError && !isCounterOfferOpen && (
              <p className="text-sm text-red-400">{offerError}</p>
            )}

            <Link
              href="/player/tournaments/offers"
              className="inline-block text-sm font-semibold text-lime underline"
            >
              View my tournament offers →
            </Link>
          </div>

        </div>


{isCounterOfferOpen && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
    <div className="w-full max-w-lg rounded-3xl bg-cream p-6 shadow-2xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Tournament negotiation</p>
          <h2 className="mt-2 text-2xl font-bold text-ink">
            Make a Counter Offer
          </h2>
          <p className="mt-2 text-sm text-ink/60">
            Suggest a different price or timing to the venue owner.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCounterOfferOpen(false)}
          className="rounded-full px-3 py-1 text-2xl text-ink/60 hover:bg-mist"
          aria-label="Close counter offer"
        >
          ×
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-sm font-semibold text-ink">
            Your proposed price (PKR)
          </label>
          <input
            type="number"
            min="1"
            value={counterPrice}
            onChange={(e) => setCounterPrice(e.target.value)}
            className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink outline-none focus:ring-2 focus:ring-ink"
            placeholder="Enter your price"
          />
          <p className="mt-1 text-xs text-ink/50">
            Current price: PKR {item.pricePKR.toLocaleString()}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-ink">
              Proposed start time
            </label>
            <input
              type="time"
              value={counterStartTime}
              onChange={(e) => setCounterStartTime(e.target.value)}
              className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink outline-none focus:ring-2 focus:ring-ink"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-ink">
              Proposed end time
            </label>
            <input
              type="time"
              value={counterEndTime}
              onChange={(e) => setCounterEndTime(e.target.value)}
              className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-ink">
            Message (optional)
          </label>
          <textarea
            value={counterMessage}
            onChange={(e) => setCounterMessage(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Tell the venue owner why you are suggesting this offer..."
            className="w-full resize-none rounded-xl border border-line bg-white px-4 py-3 text-ink outline-none focus:ring-2 focus:ring-ink"
          />
        </div>

        {offerError && (
          <p className="text-sm text-red-600">{offerError}</p>
        )}

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setIsCounterOfferOpen(false)}
            disabled={submittingOffer}
            className="rounded-xl border border-line px-6 py-3 font-semibold text-ink hover:bg-mist disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={submitCounterOffer}
            disabled={submittingOffer}
            className="rounded-xl bg-forest px-6 py-3 font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submittingOffer ? "Sending..." : "Send Counter Offer"}
          </button>
        </div>
      </div>
    </div>
  </div>
)}


      </div>
    </div>
  );
}
