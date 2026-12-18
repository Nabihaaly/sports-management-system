"use client";

import VibeMatchDrawer from "@/Components/VibeMatchDrawer";
import type { MatchedPlayer } from "@/services/playerMatching";

interface BookingSidebarWithVibeProps {
  courtId?: string;
  courtName?: string;
  sport?: string;
  dayLabel: string;
  timeLabel: string;
  usualPricePKR?: number | null;
  totalPricePKR: number;
  discountPercent?: number;
  canCheckout: boolean;
  onPayFull: () => void;
  onSplitWithFriends: () => void;
  onContinueCheckout: () => void;
  onInvitePlayer?: (player: MatchedPlayer) => void;
}

export default function BookingSidebarWithVibe({
  courtId,
  courtName,
  sport,
  dayLabel,
  timeLabel,
  usualPricePKR,
  totalPricePKR,
  discountPercent = 0,
  canCheckout,
  onPayFull,
  onSplitWithFriends,
  onContinueCheckout,
  onInvitePlayer,
}: BookingSidebarWithVibeProps) {
  return (
    <aside className="flex w-full flex-col gap-5">
      {/* YOUR BOOKING card */}
      <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <div className="bg-[#113b2d] px-6 py-5 text-white">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#eef86b]">
            Your booking
          </p>
          <h2 className="mt-1 font-heading text-2xl font-black uppercase tracking-tight">
            {courtName || "Select a court"}
          </h2>
          <p className="mt-0.5 text-xs text-stone-200">{sport || "Sport"}</p>
        </div>

        <div className="space-y-3 px-6 py-5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Day</span>
            <span className="font-semibold text-stone-900">{dayLabel}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Time</span>
            <span className="font-semibold text-stone-900">{timeLabel}</span>
          </div>

          {usualPricePKR != null && usualPricePKR > totalPricePKR && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-400">Usual price</span>
              <span className="text-stone-400 line-through">
                Rs {usualPricePKR.toLocaleString()}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-dashed border-stone-200 pt-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-stone-900">Total</span>
              {discountPercent > 0 && (
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  {discountPercent}% off
                </span>
              )}
            </div>
            <span className="text-xl font-black text-stone-900">
              Rs {totalPricePKR.toLocaleString()}
            </span>
          </div>

          <div className="pt-2">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-stone-500">
              Payment
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onPayFull}
                className="rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800"
              >
                Pay full
              </button>
              <button
                type="button"
                onClick={onSplitWithFriends}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-900 transition hover:bg-stone-50"
              >
                Split with friends
              </button>
            </div>

            <button
              type="button"
              onClick={onContinueCheckout}
              disabled={!canCheckout}
              className="mt-2.5 w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-400"
            >
              Continue to checkout
            </button>
          </div>
        </div>
      </div>

      {/* Card ke neeche page par: Vibe Check + Find players + Top-10 ML popup */}
      <VibeMatchDrawer
        courtId={courtId}
        courtName={courtName}
        sport={sport}
        onInvitePlayer={onInvitePlayer}
      />
    </aside>
  );
}