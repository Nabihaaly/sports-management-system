"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import RequireRole from "@/Components/RequireRole";
import {
  getMyRewards,
  MyRewards,
  RewardTransactionType,
  TIER_STYLES,
} from "@/services/rewards";

const TYPE_LABEL: Record<RewardTransactionType, string> = {
  EARNED: "Earned",
  REDEEMED: "Used",
  REVERSED: "Taken back",
  REFUNDED: "Returned",
  TIER_UP: "Level up",
  TIER_DOWN: "Level change",
};

const TYPE_BADGE: Record<RewardTransactionType, string> = {
  EARNED: "badge-success",
  REDEEMED: "badge-warning",
  REVERSED: "badge-danger",
  REFUNDED: "badge-success",
  TIER_UP: "badge-success",
  TIER_DOWN: "badge-danger",
};

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function RewardsContent() {
  const [rewards, setRewards] = useState<MyRewards | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyRewards()
      .then(setRewards)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Unable to load rewards.")
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-muted">Loading your rewards...</p>;
  }

  if (error || !rewards) {
    return (
      <p className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
        {error || "Unable to load rewards."}
      </p>
    );
  }

  const { balance, tier, tierLabel, bookingCount, nextTier, tiers, rules, history } =
    rewards;

  const canRedeem = balance >= rules.minPointsToRedeem;

  return (
    <div className="space-y-6">
      {/* Balance + level */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card-dark p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Points balance
          </p>
          <p className="mt-2 font-heading text-5xl font-black text-white">
            {balance.toLocaleString()}
          </p>
          <p className="mt-2 text-sm text-white/70">
            {canRedeem
              ? `Worth Rs ${(balance * rules.pointValuePKR).toLocaleString()} off your bookings.`
              : `Collect ${rules.minPointsToRedeem - balance} more to start using points.`}
          </p>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow">Your level</p>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${TIER_STYLES[tier]}`}
            >
              {tierLabel}
            </span>
          </div>

          <p className="mt-3 text-sm text-muted">
            {bookingCount} paid booking{bookingCount === 1 ? "" : "s"}
          </p>

          {nextTier ? (
            <>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-mist">
                <div
                  className="h-full rounded-full bg-forest transition-all"
                  style={{ width: `${nextTier.progressPercent}%` }}
                />
              </div>
              <p className="mt-2 text-sm font-medium text-ink">
                {nextTier.bookingsNeeded} more booking
                {nextTier.bookingsNeeded === 1 ? "" : "s"} for{" "}
                {nextTier.label}
              </p>
            </>
          ) : (
            <>
              <div className="mt-3 h-3 w-full rounded-full bg-forest" />
              <p className="mt-2 text-sm font-medium text-ink">
                Top level reached
              </p>
            </>
          )}
        </div>
      </div>

      {/* Levels and benefits */}
      <div className="card p-6">
        <p className="eyebrow">Levels &amp; benefits</p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-4">Level</th>
                <th className="py-2 pr-4">Paid bookings</th>
                <th className="py-2 pr-4">Points per booking</th>
                <th className="py-2">Points per tournament</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((row, index) => {
                const nextRow = tiers[index + 1];
                return (
                  <tr
                    key={row.tier}
                    className={`border-t border-line ${
                      row.tier === tier ? "font-semibold text-ink" : "text-muted"
                    }`}
                  >
                    <td className="py-2 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${TIER_STYLES[row.tier]}`}
                      >
                        {row.label}
                      </span>
                      {row.tier === tier && (
                        <span className="ml-2 text-xs">(you)</span>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {nextRow
                        ? `${row.minBookings}–${nextRow.minBookings - 1}`
                        : `${row.minBookings}+`}
                    </td>
                    <td className="py-2 pr-4">{row.pointsPerBooking}</td>
                    <td className="py-2">{row.pointsPerTournament}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <ul className="mt-4 space-y-1 text-xs text-muted">
          <li>1 point = Rs {rules.pointValuePKR} off at checkout.</li>
          <li>
            You can use points once you have at least {rules.minPointsToRedeem}.
            Points can cover up to {rules.maxDiscountPercent}% of a price.
          </li>
          <li>Points can be used on court bookings, split shares and tournaments.</li>
          <li>Points don&apos;t expire. Cancelled bookings don&apos;t count.</li>
        </ul>
      </div>

      {/* History */}
      <div className="card p-6">
        <p className="eyebrow">Points history</p>

        {history.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line p-6 text-center">
            <p className="text-sm text-muted">
              No points yet. Book a court to start earning.
            </p>
            <Link href="/venues" className="btn-accent mt-4 inline-block">
              Book a court
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {history.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={TYPE_BADGE[row.type]}>
                      {TYPE_LABEL[row.type]}
                    </span>
                    <span className="truncate text-sm text-ink">
                      {row.reason}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {formatDateTime(row.createdAt)}
                  </p>
                </div>

                {row.points !== 0 && (
                  <span
                    className={`shrink-0 font-heading text-lg font-black ${
                      row.points > 0 ? "text-forest" : "text-danger"
                    }`}
                  >
                    {row.points > 0 ? "+" : ""}
                    {row.points}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function RewardsPage() {
  return (
    <RequireRole role="PLAYER">
      <div className="page">
        <p className="eyebrow">Player</p>
        <h1 className="page-title mt-1">Rewards</h1>
        <p className="mt-2 text-sm text-muted">
          Earn points every time you play. More bookings unlock higher levels
          and more points.
        </p>

        <div className="mt-8">
          <RewardsContent />
        </div>
      </div>
    </RequireRole>
  );
}
