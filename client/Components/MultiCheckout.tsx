"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { confirmBooking, getBooking } from "@/services/playerDashboard";
import { format12h, shortDate } from "@/lib/dates";
import { showEarnedToast } from "@/lib/rewardToast";
import {
  getMyRewards,
  MyRewards,
  previewRedeemablePoints,
} from "@/services/rewards";

type Held = {
  id: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  bookingDate: string;
  startTime: string;
  endTime: string;
  totalPricePKR: number;
  courtName: string;
  venueName: string;
  venueId: string;
  isHoldExpired?: boolean;
};

type Row = { id: string; booking: Held | null; error: string };

// Checkout for several slots picked together (one booking per slot).
// Used when the URL is /checkout?bookingIds=a,b,c. Single bookings and split
// bookings keep using the normal checkout.
const MultiCheckout = ({ ids }: { ids: string[] }) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  // Reward points: preview per slot; the server decides each one at payment
  const [rewards, setRewards] = useState<MyRewards | null>(null);
  const [usePoints, setUsePoints] = useState(false);

  useEffect(() => {
    getMyRewards().then(setRewards).catch(() => setRewards(null));
  }, []);

  const load = useCallback(async () => {
    const results = await Promise.allSettled(ids.map((id) => getBooking(id)));
    setRows(
      results.map((r, i) =>
        r.status === "fulfilled"
          ? { id: ids[i], booking: r.value as Held, error: "" }
          : {
              id: ids[i],
              booking: null,
              error: r.reason instanceof Error ? r.reason.message : "Could not load this booking",
            },
      ),
    );
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(",")]);

  useEffect(() => {
    load();
  }, [load]);

  const payable = rows.filter((r) => r.booking?.status === "PENDING" && !r.booking.isHoldExpired);
  const confirmed = rows.filter((r) => r.booking?.status === "CONFIRMED");
  const total = payable.reduce((sum, r) => sum + (r.booking?.totalPricePKR ?? 0), 0);

  // Points go slot by slot while the balance allows (min 100 each time,
  // at most 20% of each slot's price).
  const pointsPlan: Record<string, number> = {};
  if (rewards) {
    let balance = rewards.balance;
    for (const r of payable) {
      const points = previewRedeemablePoints(balance, r.booking?.totalPricePKR ?? 0, rewards.rules);
      if (points > 0) {
        pointsPlan[r.id] = points;
        balance -= points;
      }
    }
  }
  const plannedPoints = Object.values(pointsPlan).reduce((a, b) => a + b, 0);
  const plannedDiscount = rewards ? plannedPoints * rewards.rules.pointValuePKR : 0;
  const payTotal = total - (usePoints ? plannedDiscount : 0);
  const allDone = rows.length > 0 && confirmed.length === rows.length;

  const confirmAll = async () => {
    setConfirming(true);
    let failed = 0;
    for (const r of payable) {
      try {
        const result = await confirmBooking(r.id, usePoints && Boolean(pointsPlan[r.id]));
        showEarnedToast(result?.reward);
      } catch {
        failed += 1;
      }
    }
    await load();
    setConfirming(false);
    if (failed > 0) {
      toast.error(`${failed} slot${failed === 1 ? "" : "s"} could not be confirmed`);
    } else {
      toast.success("All slots confirmed");
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-4 w-24 animate-pulse rounded-2xl bg-mist" />
        <div className="h-12 w-3/4 animate-pulse rounded-2xl bg-mist" />
        <div className="h-72 animate-pulse rounded-3xl bg-mist" />
      </div>
    );
  }

  const first = rows.find((r) => r.booking)?.booking;

  const badge = (r: Row) => {
    if (!r.booking) return <span className="badge-danger">Not found</span>;
    if (r.booking.status === "CONFIRMED") return <span className="badge-success">Confirmed</span>;
    if (r.booking.status === "CANCELLED") return <span className="badge-danger">Cancelled</span>;
    if (r.booking.isHoldExpired) return <span className="badge-danger">Hold expired</span>;
    return <span className="badge-warning">Held</span>;
  };

  const list = (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-mist/60 px-4 py-3">
          {r.booking ? (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">
                {format12h(r.booking.startTime)} – {format12h(r.booking.endTime)}
              </span>
              <span className="block truncate text-xs text-muted">
                {shortDate(r.booking.bookingDate)} · {r.booking.courtName}
              </span>
            </span>
          ) : (
            <span className="text-sm text-danger">{r.error}</span>
          )}
          <span className="flex shrink-0 items-center gap-3">
            {r.booking && (
              <span className="font-heading text-base font-black text-ink">
                Rs {r.booking.totalPricePKR.toLocaleString()}
              </span>
            )}
            {badge(r)}
          </span>
        </li>
      ))}
    </ul>
  );

  if (allDone) {
    return (
      <div className="card-dark p-6 text-center sm:p-10">
        <span className="inline-flex items-center rounded-pill bg-lime px-3 py-1 text-xs font-semibold text-ink">
          Confirmed
        </span>
        <h1 className="mt-4 font-heading text-4xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-5xl">
          You&apos;re booked
        </h1>
        <p className="mt-3 text-sm text-white/70">
          {rows.length} slots are locked in. See you on court.
        </p>
        <div className="card mt-8 text-left">
          <p className="eyebrow">{first?.venueName}</p>
          <div className="mt-3">{list}</div>
        </div>
        <Link href="/dashboard" className="btn-accent mt-8">
          Back to venues
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="eyebrow">Checkout</p>
      <h1 className="page-title mt-1">Confirm your slots</h1>
      <p className="mt-2 text-sm text-muted">
        {first ? `${first.venueName} · ` : ""}Slots are held for 10 minutes. Confirm before the hold runs out.
      </p>

      <div className="card mt-6">
        <p className="eyebrow">
          {rows.length} slot{rows.length === 1 ? "" : "s"}
        </p>
        <div className="mt-3">{list}</div>
      </div>

      {payable.length > 0 ? (
        <>
          <div className="card-lime mt-4 flex items-end justify-between gap-4">
            <p className="eyebrow text-ink/60">
              Total · {payable.length} slot{payable.length === 1 ? "" : "s"}
            </p>
            <p className="font-heading text-3xl font-black leading-none text-ink">
              Rs {payTotal.toLocaleString()}
            </p>
          </div>
          {rewards && plannedPoints > 0 && (
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-mist/40 p-3">
              <input
                type="checkbox"
                checked={usePoints}
                onChange={(e) => setUsePoints(e.target.checked)}
                className="mt-1 h-4 w-4 accent-forest"
              />
              <span className="text-sm">
                <span className="font-semibold text-ink">
                  Use {plannedPoints} points: Rs {plannedDiscount.toLocaleString()} off
                </span>
                <span className="block text-xs text-muted">
                  You have {rewards.balance} points. Points can cover up to{" "}
                  {rewards.rules.maxDiscountPercent}% of each slot.
                </span>
              </span>
            </label>
          )}
          <button type="button" onClick={confirmAll} disabled={confirming} className="btn-primary mt-4 w-full">
            {confirming
              ? "Processing..."
              : payable.length === 1
                ? "Confirm booking"
                : `Confirm ${payable.length} bookings`}
          </button>
        </>
      ) : (
        <div className="mt-4 rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
          Nothing left to confirm here.{" "}
          {first && (
            <Link href={`/venue/${first.venueId}`} className="font-semibold text-ink underline underline-offset-4">
              Pick slots again
            </Link>
          )}
        </div>
      )}
    </>
  );
};

export default MultiCheckout;
