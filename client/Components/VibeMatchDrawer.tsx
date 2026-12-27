"use client";

import { useState } from "react";
import Link from "next/link";
import {
  getBestMatchedPlayers,
  type MatchedPlayer,
  type MatchedPlayersResponse,
} from "@/services/playerMatching";

interface VibeMatchDrawerProps {
  courtId?: string;
  courtName?: string;
  sport?: string;
  variant?: "card" | "inline";
  onInvitePlayer?: (player: MatchedPlayer) => void;
}

function formatOverlap(fromIso: string, untilIso: string): string {
  const from = new Date(fromIso);
  const until = new Date(untilIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(until.getTime())) {
    return "Flexible window";
  }
  const day = from.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
  });
  const start = from.toLocaleTimeString("en-PK", {
    hour: "numeric",
    minute: "2-digit",
  });
  const end = until.toLocaleTimeString("en-PK", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} · ${start} – ${end}`;
}

export default function VibeMatchDrawer({
  courtId,
  courtName,
  sport,
  variant = "inline",
  onInvitePlayer,
}: VibeMatchDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<MatchedPlayersResponse | null>(null);
  const [invitedIds, setInvitedIds] = useState<Record<string, boolean>>({});

  const handleOpenAndFetch = async () => {
    setIsOpen(true);
    setError("");
    setLoading(true);

    try {
      const res = await getBestMatchedPlayers({
        courtId,
        limit: 10,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load matched players right now.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = (player: MatchedPlayer) => {
    setInvitedIds((prev) => ({ ...prev, [player.userId]: true }));
    onInvitePlayer?.(player);
  };

  const matches = (data?.matches ?? []).slice(0, 10);

  return (
    <>
      {variant === "inline" ? (
        <button
          type="button"
          onClick={handleOpenAndFetch}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl bg-[#eef86b] px-5 py-2.5 text-base font-extrabold tracking-wide text-[#113b2d] shadow-sm ring-1 ring-[#113b2d]/10 transition hover:bg-[#e3ee55] disabled:cursor-not-allowed disabled:opacity-60 sm:text-lg"
        >
          <span>{loading ? "Checking..." : "Find players"}</span>
          <span aria-hidden="true" className="text-base leading-none sm:text-lg">
            &rarr;
          </span>
        </button>
      ) : (
        <section
          aria-label="Vibe check matchmaking"
          className="w-full rounded-3xl border border-stone-200/90 bg-[#f6f4ee] p-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#113b2d]">
              ML Matchmaking
            </span>
            <span className="rounded-full bg-[#eef86b] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-900">
              Top 10
            </span>
          </div>

          <h3 className="mt-2 font-heading text-lg font-black uppercase leading-tight tracking-tight text-stone-900">
            Want players who make vibe check?
          </h3>

          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            Match up to 10 players using your sport, skill level, time overlap,
            Karachi area distance, and budget.
          </p>

          <button
            type="button"
            onClick={handleOpenAndFetch}
            disabled={loading}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#113b2d] px-4 py-3 text-sm font-semibold text-[#eef86b] transition hover:bg-[#194f3d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{loading ? "Checking vibe matches..." : "Find players"}</span>
            <span aria-hidden="true">&rarr;</span>
          </button>
        </section>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Best matched players"
        >
          <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-[#faf8f3] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-stone-200/80 px-6 py-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#113b2d]">
                  Vibe Check · Top 10 ML Matches
                </p>
                <h2 className="mt-1 font-heading text-2xl font-black uppercase tracking-tight text-stone-900">
                  Best matched players
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  {courtName ? `${courtName} · ` : ""}
                  {data?.myRequest?.preferredSport || sport || "All sports"}
                  {data?.myRequest?.budget != null
                    ? ` · Budget Rs ${data.myRequest.budget.toLocaleString()}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close popup"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-300 text-lg text-stone-700 transition hover:bg-stone-200/60"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {loading && (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-stone-100"
                    />
                  ))}
                </div>
              )}

              {!loading && error && /request to play/i.test(error) && (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
                  <p className="font-heading text-base font-bold text-stone-900">
                    Tell us when you want to play
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    First choose your sport and time. Then we can find players for you.
                  </p>
                  <Link
                    href="/dashboard"
                    className="mt-4 inline-flex rounded-xl bg-[#113b2d] px-4 py-2 text-xs font-semibold text-[#eef86b] hover:bg-[#194f3d]"
                  >
                    Go to Play page
                  </Link>
                </div>
              )}

              {!loading && error && !/request to play/i.test(error) && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <p className="font-semibold">Couldn&apos;t fetch matches</p>
                  <p className="mt-1 text-xs">{error}</p>
                  <button
                    type="button"
                    onClick={handleOpenAndFetch}
                    className="mt-3 rounded-xl bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!loading && !error && matches.length === 0 && (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
                  <p className="font-heading text-base font-bold text-stone-900">
                    No players found yet
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    No one wants to play your sport at your time right now.
                    Try another time, or check again later.
                  </p>
                </div>
              )}

              {!loading && !error && matches.length > 0 && (
                <div className="space-y-3">
                  {matches.map((player, idx) => {
                    const alreadyInvited = !!invitedIds[player.userId];
                    return (
                      <div
                        key={player.userId}
                        className="rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-[#113b2d]/40"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eef86b] text-xs font-extrabold text-stone-900">
                                #{idx + 1}
                              </span>
                              <h3 className="text-base font-bold text-stone-900">
                                {player.displayName}
                              </h3>
                              {player.skillLevel && (
                                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
                                  {player.skillLevel}
                                </span>
                              )}
                            </div>

                            <p className="mt-1.5 text-xs text-stone-600">
                              {player.areaName ? `${player.areaName} · ` : ""}
                              {formatOverlap(
                                player.overlapFrom,
                                player.overlapUntil,
                              )}
                              {player.budget != null
                                ? ` · Budget Rs ${player.budget.toLocaleString()}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <div className="text-lg font-black text-[#113b2d]">
                                {player.score}%
                              </div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">
                                Vibe match
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={alreadyInvited}
                              onClick={() => handleInvite(player)}
                              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                                alreadyInvited
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-stone-900 text-white hover:bg-stone-800"
                              }`}
                            >
                              {alreadyInvited ? "Invited" : "Invite"}
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {player.reasons.map((reason) => (
                              <span
                                key={reason}
                                className="rounded-lg bg-[#f6f4ee] px-2 py-0.5 text-[11px] font-medium text-stone-700"
                              >
                                {reason}
                              </span>
                            ))}
                          </div>

                          <div className="text-[11px] text-stone-500">
                            Time {player.breakdown.time} · Skill{" "}
                            {player.breakdown.skill} · Budget{" "}
                            {player.breakdown.budget}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-stone-200/80 bg-[#f6f4ee] px-6 py-3.5">
              <span className="text-xs text-stone-500">
                Showing {matches.length} of up to 10 ranked players
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}