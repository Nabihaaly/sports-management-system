"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import RequireRole from "@/Components/RequireRole";
import RacketBuddy from "@/Components/RacketBuddy";
import { useSports } from "@/Context/SportsContext";
import { getPaymentStatus, PaymentStatus } from "@/services/payments";

// Safepay sends the player back here after paying (?payment=<our payment id>).
// Coming back is NOT proof of payment: we wait until the server says PAID.
const POLL_MS = 3000;
const GIVE_UP_MS = 2 * 60 * 1000;

const Confirming = () => {
  const params = useSearchParams();
  const { session } = useSports();
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "champ";
  // Safepay appends its own ?tracker=... to our return URL, which can mangle
  // the payment param into "<id>?tracker=track_...". Keep only the id part,
  // and fall back to the tracker when the payment param is lost entirely.
  const rawPayment = params.get("payment") ?? "";
  const cleanPayment = rawPayment.split("?")[0].split("&")[0].trim();
  const rawTracker = params.get("tracker") ?? rawPayment.split("tracker=")[1] ?? "";
  const cleanTracker = rawTracker.split("?")[0].split("&")[0].trim();
  const paymentId = cleanPayment || cleanTracker;
  const [status, setStatus] = useState<PaymentStatus | "TIMEOUT" | "ERROR">("PENDING");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!paymentId) {
      setStatus("ERROR");
      setError("Missing payment reference.");
      return;
    }
    let stopped = false;
    const started = Date.now();

    const check = async () => {
      try {
        const p = await getPaymentStatus(paymentId);
        if (stopped) return;
        setNote(p.note);
        if (p.status !== "PENDING") {
          setStatus(p.status);
          return;
        }
        if (Date.now() - started > GIVE_UP_MS) {
          setStatus("TIMEOUT");
          return;
        }
        setTimeout(check, POLL_MS);
      } catch (e) {
        if (stopped) return;
        setStatus("ERROR");
        setError(e instanceof Error ? e.message : "Could not check the payment");
      }
    };
    check();
    return () => {
      stopped = true;
    };
  }, [paymentId]);

  const box = "card mx-auto mt-10 max-w-md p-8 text-center";

  if (status === "PENDING") {
    return (
      <div className={box} aria-live="polite">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-mist border-t-ink" aria-hidden="true" />
        <h1 className="section-title mt-5">Confirming your payment…</h1>
        <p className="mt-2 text-sm text-muted">This usually takes a few seconds. Please keep this page open.</p>
      </div>
    );
  }

  if (status === "PAID") {
    return (
      <div className={box}>
        <div className="relative mx-auto w-fit" aria-hidden="true">
          <span className="tick-pop mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-lime text-coal">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path className="tick-draw" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          {/* Khellu celebrates: jumps in a moment after the tick lands */}
          <div className="khellu-cheer absolute -right-20 bottom-0">
            <RacketBuddy pose="racket" greet className="h-16 w-auto text-ink" />
          </div>
        </div>
        <h1 className="mt-5 font-heading text-3xl font-black uppercase leading-tight tracking-tight text-ink">
          See you on court,
          <br />
          {firstName}
        </h1>
        <p className="mt-3 text-sm text-muted">
          Paid and confirmed. Your bookings are in your account, under My bookings.
        </p>
        <p className="mt-2 text-sm font-semibold text-ink">— Khellu</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/account?tab=bookings" className="btn-primary">My bookings</Link>
          <Link href="/venues" className="btn-outline">Book another court</Link>
        </div>
      </div>
    );
  }

  if (status === "NEEDS_REFUND") {
    return (
      <div className={box}>
        <h1 className="section-title">Paid, but the slot was lost</h1>
        <p className="mt-2 text-sm text-muted">
          Your payment went through, but your hold had already expired, so the booking could not be confirmed.
          The venue will refund you. {note}
        </p>
        <Link href="/venues" className="btn-outline mt-6">Pick another slot</Link>
      </div>
    );
  }

  if (status === "FAILED") {
    return (
      <div className={box}>
        <h1 className="section-title">Payment failed</h1>
        <p className="mt-2 text-sm text-muted">No money was taken. Your slot may still be held for a few minutes.</p>
        <Link href="/dashboard" className="btn-primary mt-6">Try again</Link>
      </div>
    );
  }

  return (
    <div className={box}>
      <h1 className="section-title">{status === "TIMEOUT" ? "Still waiting for the bank" : "Something went wrong"}</h1>
      <p className="mt-2 text-sm text-muted">
        {status === "TIMEOUT"
          ? "We have not heard back yet. If money was taken, your booking will confirm automatically. Check your dashboard in a minute."
          : error}
      </p>
      <Link href="/dashboard" className="btn-outline mt-6">Go to my dashboard</Link>
    </div>
  );
};

export default function ConfirmingPage() {
  return (
    <RequireRole role="PLAYER">
      <div className="page">
        <Suspense fallback={null}>
          <Confirming />
        </Suspense>
      </div>
    </RequireRole>
  );
}
