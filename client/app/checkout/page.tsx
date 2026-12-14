
"use client";

import RequireRole from '@/Components/RequireRole';
import {
  getBooking,
  confirmBooking,
  confirmSplitPayment,
} from '../../services/playerDashboard';
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import MultiCheckout from "@/Components/MultiCheckout";
import UsePointsOption from "@/Components/UsePointsOption";
import { showEarnedToast } from "@/lib/rewardToast";

const CheckoutContent = () => {
  const bookingId = useSearchParams().get("bookingId");

  const [booking, setBooking] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Reward points discount (preview; the server decides when paying)
  const [usePoints, setUsePoints] = useState(false);
  const [pointsDiscount, setPointsDiscount] = useState(0);

  useEffect(() => {
    if (!bookingId) return;

    getBooking(bookingId)
      .then(setBooking)
      .catch((e) => setError(e.message));
  }, [bookingId]);

  const handleConfirm = async () => {
    try {
      setError("");
      setLoading(true);

      if (booking.bookingType === "SPLIT") {
        // Record this participant's payment
        const result = await confirmSplitPayment(booking.id, usePoints);
        showEarnedToast(result?.reward);

        // Fetch the complete updated booking again
        const updatedBooking = await getBooking(booking.id);
        setBooking(updatedBooking);
      } else {
        const updatedBooking = await confirmBooking(booking.id, usePoints);
        showEarnedToast(updatedBooking?.reward);
        setBooking(updatedBooking);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Correct amount for the current participant
  const amount =
    booking?.bookingType === "SPLIT"
      ? booking.currentParticipant?.amountPKR
      : booking?.totalPricePKR;

  if (error && !booking) {
    return (
      <p className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
        {error}
      </p>
    );
  }

  if (!booking) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-4 w-24 animate-pulse rounded-2xl bg-mist" />
        <div className="h-12 w-3/4 animate-pulse rounded-2xl bg-mist" />
        <div className="h-72 animate-pulse rounded-3xl bg-mist" />
      </div>
    );
  }

  const isSplit = booking.bookingType === "SPLIT";
  const amountLabel = isSplit ? "Your share" : "Total";
  const amountText = `Rs ${Number(amount ?? 0).toLocaleString()}`;

  // Discount already applied (after payment) or chosen now (before payment)
  const paidDiscount = isSplit
    ? booking.currentParticipant?.rewardDiscountPKR ?? 0
    : booking.rewardDiscountPKR ?? 0;
  const chosenDiscount = usePoints ? pointsDiscount : 0;
  const payNowText = `Rs ${Math.max(
    0,
    Number(amount ?? 0) - chosenDiscount
  ).toLocaleString()}`;
  const paidText = `Rs ${Math.max(
    0,
    Number(amount ?? 0) - paidDiscount
  ).toLocaleString()}`;

  const pointsOption = (
    <div className="mt-6">
      <UsePointsOption
        pricePKR={Number(amount ?? 0)}
        checked={usePoints}
        onChange={(checked, discount) => {
          setUsePoints(checked);
          setPointsDiscount(discount);
        }}
      />
    </div>
  );

  const participants: any[] = Array.isArray(booking.participants)
    ? booking.participants
    : [];

  const participantName = (p: any) =>
    p.displayName ||
    p.name ||
    p.user?.displayName ||
    p.user?.name ||
    (p.isCreator ? "Organiser" : "Player");

  const participantBadge = (p: any) => {
    if (p.invitationStatus === "DECLINED") {
      return <span className="badge-danger">Declined</span>;
    }
    if (p.paymentStatus === "PAID") {
      return <span className="badge-success">Paid</span>;
    }
    return <span className="badge-warning">Pending</span>;
  };

  // Booking is confirmed only when everyone has paid
  if (booking.status === "CONFIRMED") {
    return (
      <div className="card-dark p-6 text-center sm:p-10">
        <span className="inline-flex items-center rounded-pill bg-lime px-3 py-1 text-xs font-semibold text-ink">
          Confirmed
        </span>

        <h1 className="mt-4 font-heading text-4xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-5xl">
          You&apos;re booked
        </h1>

        <p className="mt-3 text-sm text-white/70">
          {isSplit
            ? "Everyone has paid their share. See you on court."
            : "Your slot is locked in. See you on court."}
        </p>

        <div className="card mt-8 text-left">
          <p className="eyebrow">Booking details</p>

          <p className="mt-2 font-heading text-xl font-black uppercase leading-[0.95] tracking-tight text-ink">
            {booking.courtName}
          </p>
          <p className="mt-1 text-sm text-muted">{booking.venueName}</p>

          <p className="mt-2 font-medium text-ink">
            {booking.bookingDate} · {booking.startTime} - {booking.endTime}
          </p>

          {paidDiscount > 0 && (
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
              <span className="text-muted">Reward points discount</span>
              <span className="font-semibold text-forest">
                − Rs {paidDiscount.toLocaleString()}
              </span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <span className="text-sm text-muted">
              {isSplit ? "Your share paid" : "Total paid"}
            </span>
            <span className="font-heading text-xl font-black text-ink">
              {paidText}
            </span>
          </div>
        </div>

        <Link href="/dashboard" className="btn-accent mt-8">
          Back to home
        </Link>
      </div>
    );
  }

  // Check whether this participant has already paid
  const hasPaid =
    booking.bookingType === "SPLIT" &&
    booking.currentParticipant?.paymentStatus === "PAID";

  return (
    <div>
      <p className="eyebrow">Checkout</p>
      <h1 className="page-title mt-1">
        {isSplit ? "Pay your share" : "Confirm your booking"}
      </h1>

      <div className="card mt-8 p-6">
        <p className="eyebrow">Order summary</p>

        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Court</dt>
            <dd className="text-right font-medium text-ink">
              {booking.courtName} ({booking.sport})
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Venue</dt>
            <dd className="text-right font-medium text-ink">
              {booking.venueName}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Address</dt>
            <dd className="text-right font-medium text-ink">
              {booking.address}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Date</dt>
            <dd className="text-right font-medium text-ink">
              {booking.bookingDate}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Time</dt>
            <dd className="text-right font-medium text-ink">
              {booking.startTime} - {booking.endTime}
            </dd>
          </div>
        </dl>

        {isSplit && participants.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <p className="eyebrow">Participants</p>

            <ul className="mt-3 space-y-2">
              {participants.map((p: any, index: number) => (
                <li
                  key={p.id ?? p.userId ?? index}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-mist/60 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {participantName(p)}
                      {p.isCreator && (
                        <span className="ml-2 text-xs font-medium text-muted">
                          Organiser
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted">
                      Rs {Number(p.amountPKR ?? 0).toLocaleString()}
                    </p>
                  </div>
                  {participantBadge(p)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="card-lime mt-6 flex items-center justify-between p-5">
          <div>
            <p className="eyebrow text-ink/60">{amountLabel}</p>
            {isSplit && booking.totalPricePKR != null && (
              <p className="mt-1 text-xs text-ink/70">
                of Rs {Number(booking.totalPricePKR).toLocaleString()} total
              </p>
            )}
          </div>
          <span className="font-heading text-3xl font-black uppercase tracking-tight text-ink">
            {amountText}
          </span>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {booking.bookingType === "SPLIT" ? (
        hasPaid ? (
          <div className="card-dark mt-6 text-center">
            <span className="badge-success">Your share is paid</span>

            <p className="mt-3 font-heading text-2xl font-black uppercase leading-[0.95] tracking-tight text-white">
              Waiting for the others
            </p>

            <p className="mt-2 text-sm text-white/70">
              Your booking will be confirmed once everyone has paid their
              share.
            </p>
          </div>
        ) : (
          <>
            {pointsOption}

            <p className="mt-6 text-sm text-muted">
              You have 20 minutes to complete your split booking payment.
            </p>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={loading}
              className="btn-primary mt-3 w-full"
            >
              {loading ? "Processing..." : `Pay ${payNowText}`}
            </button>
          </>
        )
      ) : (
        <>
          {pointsOption}

          <p className="mt-6 text-sm text-muted">
            Your slot is held for 10 minutes.
          </p>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className="btn-primary mt-3 w-full"
          >
            {loading
              ? "Processing..."
              : chosenDiscount > 0
                ? `Confirm & pay ${payNowText}`
                : "Confirm booking"}
          </button>
        </>
      )}
    </div>
  );
};

// /checkout?bookingIds=a,b → several slots picked together (one booking each).
// /checkout?bookingId=a   → the normal single / split checkout above.
const CheckoutSwitch = () => {
  const ids = (useSearchParams().get("bookingIds") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  return ids.length > 0 ? <MultiCheckout ids={ids} /> : <CheckoutContent />;
};

const Page = () => {
  return (
    <RequireRole role="PLAYER">
      <div className="page-narrow max-w-xl">
        <Suspense
          fallback={
            <div className="space-y-4" aria-busy="true">
              <div className="h-4 w-24 animate-pulse rounded-2xl bg-mist" />
              <div className="h-12 w-3/4 animate-pulse rounded-2xl bg-mist" />
              <div className="h-72 animate-pulse rounded-3xl bg-mist" />
            </div>
          }
        >
          <CheckoutSwitch />
        </Suspense>
      </div>
    </RequireRole>
  );
};

export default Page;
