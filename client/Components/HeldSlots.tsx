"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { getHeldBookings, withdrawSplitBooking } from "@/services/playerDashboard";

type Held = {
  id: string;
  venueName: string;
  courtName: string;
  sport: string;
  totalPricePKR: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  address: string;
  bookingType?: "SINGLE" | "SPLIT";
  splitStatus?: "INVITING" | "READY_FOR_PAYMENT" | null;
};

// Navbar clock: the player's active held slots, with checkout / withdraw.
// Lives in the navbar so a 10-minute hold is reachable from every page.
const HeldSlots = () => {
  const [bookings, setBookings] = useState<Held[]>([]);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Close on outside click / Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [withdrawingId, setWithdrawingId] = useState("");

  const load = async (showSpinner: boolean) => {
    if (showSpinner) {
      setLoading(true);
      setError("");
    }
    try {
      const result = await getHeldBookings();
      setBookings(result.bookings || []);
    } catch (e) {
      if (showSpinner) {
        setError(e instanceof Error ? e.message : "Failed to load held slots");
      }
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  // Badge count on page load; fresh list every time the dropdown opens.
  useEffect(() => {
    load(false);
  }, []);

  const toggle = async () => {
    const shouldOpen = !open;
    setOpen(shouldOpen);
    if (shouldOpen) await load(true);
  };

  const handleWithdraw = async (bookingId: string) => {
    setWithdrawingId(bookingId);
    try {
      const result = await withdrawSplitBooking(bookingId);
      toast.success(result?.message || "Request withdrawn");
      setBookings((rows) => rows.filter((r) => r.id !== bookingId));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not withdraw this request");
    } finally {
      setWithdrawingId("");
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label="Held slots"
        title="Held slots"
        aria-expanded={open}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-pill transition hover:bg-mist hover:text-ink ${
          bookings.length > 0 ? "clock-live text-ink" : "text-muted"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
        {bookings.length > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-lime px-1 text-[11px] font-bold text-coal">
            {bookings.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-3 w-[22rem] max-w-[calc(100vw-2rem)] rounded-3xl border border-line bg-sand p-4 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow">Held slots</p>
              <h2 className="mt-1 font-heading text-xl font-black uppercase tracking-tight text-ink">
                Your held slots
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close held slots"
              className="btn-ghost h-8 w-8 px-0 text-lg"
            >
              ×
            </button>
          </div>

          {loading && (
            <div className="space-y-3" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-mist" />
              ))}
            </div>
          )}

          {error && (
            <p className="mb-3 rounded-2xl bg-danger-soft p-3 text-sm text-danger">{error}</p>
          )}

          {!loading && !error && bookings.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line p-6 text-center">
              <p className="font-heading text-base font-black uppercase tracking-tight text-ink">
                Nothing on hold
              </p>
              <p className="mt-1 text-xs text-muted">
                Pick a slot on any venue and it is held here for 10 minutes while you pay.
              </p>
            </div>
          )}

          <div className="max-h-96 space-y-3 overflow-y-auto">
            {!loading &&
              bookings.map((booking) => (
                <div key={booking.id} className="rounded-2xl bg-mist/60 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-heading text-base font-extrabold uppercase tracking-tight text-ink">
                        {booking.venueName}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted">
                        {booking.courtName} · {booking.sport}
                      </p>
                    </div>
                    <p className="shrink-0 font-heading text-base font-black text-ink">
                      PKR {booking.totalPricePKR}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="chip">
                      {new Date(booking.bookingDate).toLocaleDateString()}
                    </span>
                    <span className="chip">
                      {booking.startTime} – {booking.endTime}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-1 text-xs text-muted">{booking.address}</p>

                  {booking.bookingType === "SPLIT" && booking.splitStatus !== "READY_FOR_PAYMENT" ? (
                    <div className="mt-3 space-y-1.5">
                      <p className="rounded-2xl bg-sand px-3 py-2 text-center text-xs font-semibold text-muted">
                        Waiting for friends to accept
                      </p>
                      <button
                        type="button"
                        onClick={() => handleWithdraw(booking.id)}
                        disabled={withdrawingId === booking.id}
                        className="btn-danger w-full px-3 py-2 text-xs"
                      >
                        {withdrawingId === booking.id ? "Withdrawing..." : "Withdraw request"}
                      </button>
                    </div>
                  ) : (
                    <Link
                      href={`/checkout?bookingId=${booking.id}`}
                      onClick={() => setOpen(false)}
                      className="btn-accent mt-3 w-full px-3 py-2 text-xs"
                    >
                      Checkout →
                    </Link>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HeldSlots;
