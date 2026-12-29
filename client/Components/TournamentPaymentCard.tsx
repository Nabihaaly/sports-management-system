"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { payTournamentBooking } from "@/services/Tournaments";
import UsePointsOption from "@/Components/UsePointsOption";
import { showEarnedToast } from "@/lib/rewardToast";

type Props = {
  bookingId: string;
  totalPricePKR: number;
  startTime?: string | null;
  endTime?: string | null;
  paymentExpiresAt: string;
  // Called after a successful payment, or when the window runs out,
  // so the parent can reload its data from the server.
  onChange?: () => void;
};

// Seconds left until the deadline, ticking every second.
function useSecondsLeft(deadline: string) {
  const compute = () =>
    Math.max(
      0,
      Math.floor((new Date(deadline).getTime() - Date.now()) / 1000)
    );

  const [secondsLeft, setSecondsLeft] = useState(compute);

  useEffect(() => {
    setSecondsLeft(compute());
    const timer = setInterval(() => setSecondsLeft(compute()), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);

  return secondsLeft;
}

const formatCountdown = (total: number) => {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

// Accepted counter-offer: agreed price/time, 1-hour countdown and Pay button.
// Payment is simulated like normal court bookings; the server enforces
// the deadline, so a countdown that is out of sync cannot pay late.
export default function TournamentPaymentCard({
  bookingId,
  totalPricePKR,
  startTime,
  endTime,
  paymentExpiresAt,
  onChange,
}: Props) {
  const secondsLeft = useSecondsLeft(paymentExpiresAt);
  const expired = secondsLeft <= 0;

  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  // Reward points discount (preview; the server decides when paying)
  const [usePoints, setUsePoints] = useState(false);
  const [pointsDiscount, setPointsDiscount] = useState(0);
  const payAmount = Math.max(
    0,
    totalPricePKR - (usePoints ? pointsDiscount : 0)
  );

  // Let the parent refresh once the window closes.
  useEffect(() => {
    if (expired) onChange?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  const handlePay = async () => {
    try {
      setPaying(true);
      setError("");

      const result = await payTournamentBooking(bookingId, usePoints);

      toast.success("Payment successful. The tournament is yours!");
      showEarnedToast(result?.reward);
      onChange?.();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Payment failed. Please try again.";
      setError(message);
      toast.error(message);
      onChange?.();
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="card-dark space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-lime">
            Offer accepted
          </p>
          <p className="mt-1 font-heading text-2xl font-black text-white">
            Rs {totalPricePKR.toLocaleString()}
          </p>
          {startTime && endTime && (
            <p className="mt-1 text-sm text-white/70">
              Agreed time: {startTime} – {endTime}
            </p>
          )}
        </div>

        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-white/60">
            Time left to pay
          </p>
          <p
            className={`font-mono text-2xl font-bold ${
              expired
                ? "text-red-300"
                : secondsLeft < 5 * 60
                  ? "text-yellow-300"
                  : "text-white"
            }`}
          >
            {expired ? "00:00" : formatCountdown(secondsLeft)}
          </p>
        </div>
      </div>

      {expired ? (
        <p className="rounded-xl bg-white/10 px-4 py-3 text-sm text-white/80">
          Your 1-hour payment window has ended. This tournament is no longer
          reserved for you.
        </p>
      ) : (
        <>
        <UsePointsOption
          pricePKR={totalPricePKR}
          checked={usePoints}
          tone="dark"
          onChange={(checked, discount) => {
            setUsePoints(checked);
            setPointsDiscount(discount);
          }}
        />
        <button
          type="button"
          onClick={handlePay}
          disabled={paying}
          className="w-full rounded-xl bg-lime px-6 py-3 font-bold text-coal transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {paying
            ? "Processing..."
            : `Pay Rs ${payAmount.toLocaleString()}`}
        </button>
        </>
      )}

      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
