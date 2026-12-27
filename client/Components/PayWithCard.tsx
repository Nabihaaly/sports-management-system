"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { startCardPayment, startShareCardPayment } from "@/services/payments";

// The pay button: opens Safepay's secure page. The booking (or your share of
// a split booking) is confirmed only after Safepay tells our server the
// payment went through.
const PayWithCard = ({
  bookingIds,
  usePoints = false,
  share = false,
  label = "Pay with card",
  onBusyChange,
}: {
  bookingIds: string[];
  usePoints?: boolean;
  share?: boolean; // true: pay my own share of a split booking
  label?: string;
  // Lets the page disable things that fight with paying (e.g. the points toggle)
  onBusyChange?: (busy: boolean) => void;
}) => {
  const [busy, setBusyState] = useState(false);
  const setBusy = (b: boolean) => {
    setBusyState(b);
    onBusyChange?.(b);
  };

  const pay = async () => {
    if (busy) return; // ignore double clicks
    try {
      setBusy(true);
      const { url } = share
        ? await startShareCardPayment(bookingIds[0], usePoints)
        : await startCardPayment(bookingIds, usePoints);
      window.location.href = url; // external page, so not router.push
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start the payment");
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <button type="button" onClick={pay} disabled={busy || bookingIds.length === 0} className="btn-primary w-full">
        {busy ? "Opening secure payment..." : label}
      </button>
      <p className="mt-2 text-center text-xs text-muted">
        Secure card payment by Safepay. Test mode: pay with a test card.
      </p>
    </div>
  );
};

export default PayWithCard;
