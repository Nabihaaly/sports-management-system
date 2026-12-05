
"use client";

import RequireRole from "@/Components/RequireRole";
import PlayersNotifications from "@/Components/PlayersNotifications";
import RequestToPlay from "@/Components/RequestToPlay";

import {
  getVenues,
  getHeldBookings,
} from "../../services/playerDashboard";

import {
  searchPlayers,
  sendFriendRequest,
  PlayerSearchResult,
} from "../../services/playerProfile";
import toast from "react-hot-toast";

import { useEffect, useState } from "react";
import Link from "next/link";

const Page = () => {
  const [venues, setVenues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Player search states
  const [searchName, setSearchName] = useState("");
  const [players, setPlayers] = useState<PlayerSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  // Friend request per search result: profile id → "sending" | "sent"
  const [friendState, setFriendState] = useState<Record<string, "sending" | "sent">>({});

  const handleAddFriend = async (player: PlayerSearchResult) => {
    setFriendState((s) => ({ ...s, [player.id]: "sending" }));
    try {
      const result = await sendFriendRequest(player.id);
      toast.success(result?.message || `Friend request sent to ${player.displayName}`);
      setFriendState((s) => ({ ...s, [player.id]: "sent" }));
    } catch (e) {
      // e.g. already friends, or a request is already pending
      toast.error(e instanceof Error ? e.message : "Could not send friend request");
      setFriendState((s) => {
        const next = { ...s };
        delete next[player.id];
        return next;
      });
    }
  };

  // Held booking states
  const [heldBookings, setHeldBookings] = useState<any[]>([]);
  const [heldOpen, setHeldOpen] = useState(false);
  const [heldLoading, setHeldLoading] = useState(false);
  const [heldError, setHeldError] = useState("");

  // Load venues
  useEffect(() => {
    getVenues()
      .then(setVenues)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Search players
  const handleSearch = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!searchName.trim()) {
      setPlayers([]);
      setHasSearched(false);
      setSearchError("");
      return;
    }

    setSearching(true);
    setSearchError("");
    setHasSearched(true);

    try {
      const result = await searchPlayers(searchName);
      setPlayers(result.players);
    } catch (e) {
      setSearchError(
        e instanceof Error
          ? e.message
          : "Failed to search players"
      );
      setPlayers([]);
    } finally {
      setSearching(false);
    }
  };

  // Toggle held slots dropdown
  const handleToggleHeld = async () => {
    const shouldOpen = !heldOpen;

    setHeldOpen(shouldOpen);

    if (!shouldOpen) return;

    setHeldLoading(true);
    setHeldError("");

    try {
      const result = await getHeldBookings();
      setHeldBookings(result.bookings || []);
    } catch (e) {
      setHeldError(
        e instanceof Error
          ? e.message
          : "Failed to load held slots"
      );
    } finally {
      setHeldLoading(false);
    }
  };

  return (
    <RequireRole role="PLAYER">
      <div className="page">

        {/* Page heading, Slots Held, Notifications and Profile */}
        <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Player</p>
            <h1 className="page-title mt-2">Play</h1>
            <p className="mt-2 text-sm text-muted">
              Find a court, hold a slot, and line up your next match.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">

            <RequestToPlay />

            {/* Slots Held */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleHeld}
                title="Slots Held"
                aria-label="Open held slots"
                aria-expanded={heldOpen}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-pill border border-line bg-white text-ink transition hover:bg-mist"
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

                {heldBookings.length > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-lime px-1 text-[11px] font-bold text-ink">
                    {heldBookings.length}
                  </span>
                )}
              </button>

              {/* Held Slots Dropdown */}
              {heldOpen && (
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
                      onClick={() => setHeldOpen(false)}
                      aria-label="Close held slots"
                      className="btn-ghost h-8 w-8 px-0 text-lg"
                    >
                      ×
                    </button>
                  </div>

                  {heldLoading && (
                    <div className="space-y-3" aria-busy="true">
                      {[0, 1].map((i) => (
                        <div key={i} className="h-28 animate-pulse rounded-2xl bg-mist" />
                      ))}
                    </div>
                  )}

                  {heldError && (
                    <p className="mb-3 rounded-2xl bg-danger-soft p-3 text-sm text-danger">
                      {heldError}
                    </p>
                  )}

                  {!heldLoading &&
                    !heldError &&
                    heldBookings.length === 0 && (
                      <div className="rounded-2xl border border-dashed border-line p-6 text-center">
                        <p className="font-heading text-base font-black uppercase tracking-tight text-ink">
                          Nothing on hold
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          You don&apos;t have any active held slots.
                        </p>
                      </div>
                    )}

                  <div className="max-h-96 space-y-3 overflow-y-auto">

                    {!heldLoading &&
                      heldBookings.map((booking) => (
                        <div
                          key={booking.id}
                          className="rounded-2xl bg-mist/60 p-3"
                        >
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
                              {new Date(
                                booking.bookingDate
                              ).toLocaleDateString()}
                            </span>
                            <span className="chip">
                              {booking.startTime} – {booking.endTime}
                            </span>
                          </div>

                          <p className="mt-2 line-clamp-1 text-xs text-muted">
                            {booking.address}
                          </p>

                          {booking.bookingType === "SPLIT" &&
                          booking.splitStatus !== "READY_FOR_PAYMENT" ? (
                            <button
                              type="button"
                              disabled
                              className="btn-outline mt-3 w-full px-3 py-2 text-xs"
                            >
                              Waiting for friends to accept
                            </button>
                          ) : (
                            <Link
                              href={`/checkout?bookingId=${booking.id}`}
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

            {/* Friend Requests Heart Icon */}
            <PlayersNotifications />

            {/* Existing Profile Icon */}
            <Link
              href="/Profile"
              title="My Profile"
              aria-label="Open my profile"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-pill border border-line bg-white text-ink transition hover:bg-mist"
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
                <circle cx="12" cy="8" r="4" />
                <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
              </svg>
            </Link>

          </div>
        </div>

        {/* Search Players */}
        <section id="find-players" className="card-dark mb-12 scroll-mt-24 p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-md">
              <p className="eyebrow text-lime">Find players</p>
              <h2 className="mt-2 font-heading text-3xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-4xl">
                Need a partner<br />or an opponent?
              </h2>
              <p className="mt-3 text-sm text-white/70">
                Search by display name. Open a player&apos;s card or add them as a friend.
              </p>
            </div>

            <form onSubmit={handleSearch} className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-md">
              <input
                type="text"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder="Search players by name..."
                aria-label="Search players by name"
                className="input border-white/15 bg-white/10 text-white placeholder:text-white/50 focus:border-lime focus:bg-white/15"
              />

              <button
                type="submit"
                disabled={searching}
                className="btn-accent shrink-0"
              >
                {searching ? "Searching..." : "Search"}
              </button>
            </form>
          </div>

          {searchError && (
            <p className="mt-4 text-sm text-lime">
              {searchError}
            </p>
          )}

          {hasSearched && !searching && !searchError && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="eyebrow text-white/60">
                Search results
              </h3>

              {players.length === 0 ? (
                <p className="mt-3 text-sm text-white/70">
                  No players found with that name.
                </p>
              ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {players.map((player) => {
                    const state = friendState[player.id];
                    return (
                      <li
                        key={player.id}
                        className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-3"
                      >
                        <Link
                          href={`/players/${player.id}`}
                          className="group flex min-w-0 flex-1 items-center gap-3"
                        >
                          {player.profilePicture ? (
                            <img
                              src={player.profilePicture}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-lime"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime font-heading text-lg font-black uppercase text-ink">
                              {player.displayName.charAt(0)}
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-white group-hover:underline">
                              {player.displayName}
                            </span>
                            <span className="block truncate text-xs text-white/60">
                              {[player.city, player.skillLevel?.toLowerCase()]
                                .filter(Boolean)
                                .join(" · ") || "View profile"}
                            </span>
                          </span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleAddFriend(player)}
                          disabled={!!state}
                          className={`shrink-0 px-4 py-2 text-xs ${
                            state === "sent"
                              ? "btn-outline border-white/30 text-white disabled:opacity-100"
                              : "btn-accent"
                          }`}
                        >
                          {state === "sending"
                            ? "Sending…"
                            : state === "sent"
                              ? "Request sent"
                              : "Add friend"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Venues */}
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Venues</p>
            <h2 className="section-title mt-1">
              Available venues
            </h2>
          </div>
          {!loading && !error && venues.length > 0 && (
            <span className="chip">
              {venues.length} {venues.length === 1 ? "venue" : "venues"}
            </span>
          )}
        </div>

        {loading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-mist" />
            ))}
          </div>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        {!loading && !error && venues.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <p className="font-heading text-xl font-black uppercase tracking-tight text-ink">
              No venues yet
            </p>
            <p className="mt-2 text-sm text-muted">
              Check back soon — new courts are being added.
            </p>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {venues.map((v) => (
            <div
              key={v.id}
              className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-3xl bg-forest transition hover:-translate-y-0.5"
            >
              {v.images?.[0] && (
                <img
                  src={v.images[0]}
                  alt={v.venueName}
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />

              <span className="absolute left-4 top-4 inline-flex items-center rounded-pill bg-white/90 px-3 py-1 text-xs font-semibold text-ink">
                {v.city}
              </span>

              <div className="relative p-5 text-white">
                <h2 className="font-heading text-2xl font-black uppercase leading-[0.95] tracking-tight">
                  {v.venueName}
                </h2>

                <p className="mt-1.5 line-clamp-1 text-sm text-white/70">
                  {v.address}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {v.sports.map((sport: string) => (
                    <span
                      key={sport}
                      className="inline-flex items-center rounded-pill border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white"
                    >
                      {sport}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-white/70">
                    {v.courtCount} {v.courtCount === 1 ? "court" : "courts"}
                  </p>

                  <Link
                    href={`/venue/${v.id}`}
                    className="btn-accent px-4 py-2"
                  >
                    View venue →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </RequireRole>
  );
};

export default Page;
