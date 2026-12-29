"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import RequireRole from "@/Components/RequireRole";
import RequestToPlay from "@/Components/RequestToPlay";
import RacketBuddy from "@/Components/RacketBuddy";
import { useSports } from "@/Context/SportsContext";
import { getVenues, getMyBookings } from "../../services/playerDashboard";
import {
  searchPlayers,
  sendFriendRequest,
  getReceivedFriendRequests,
  acceptFriendRequest,
  declineFriendRequest,
  PlayerSearchResult,
  ReceivedFriendRequest,
} from "../../services/playerProfile";
import { format12h, shortDate, todayISO } from "@/lib/dates";

type MyBooking = {
  id: string;
  status: string;
  bookingType: string;
  splitStatus: string | null;
  isHoldExpired: boolean;
  bookingDate: string;
  startTime: string;
  endTime: string;
  venueId: string;
  venueName: string;
  city: string | null;
  courtName: string;
  sport: string;
  amountPKR: number | null;
  myShareStatus: string | null;
  isCreator: boolean;
};

// Player home — mockup layout: "Salam, name", next game card, play requests,
// partner search, and a row of venues. All real data, nothing invented.
const Page = () => {
  const { session } = useSports();
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "player";

  const [venues, setVenues] = useState<any[]>([]);
  const [loadingVenues, setLoadingVenues] = useState(true);
  const [venueError, setVenueError] = useState("");

  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  const [requests, setRequests] = useState<ReceivedFriendRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  // request id → "working" | "done"
  const [reqState, setReqState] = useState<Record<string, "working" | "done">>({});

  // Player search states
  const [searchName, setSearchName] = useState("");
  const [players, setPlayers] = useState<PlayerSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [friendState, setFriendState] = useState<Record<string, "sending" | "sent">>({});

  useEffect(() => {
    getVenues()
      .then(setVenues)
      .catch((e) => setVenueError(e instanceof Error ? e.message : "Could not load venues"))
      .finally(() => setLoadingVenues(false));
    getMyBookings()
      .then((data: { bookings?: MyBooking[] }) => setBookings(data.bookings ?? []))
      .catch(() => {})
      .finally(() => setLoadingBookings(false));
    getReceivedFriendRequests()
      .then((data) => setRequests(data.requests ?? []))
      .catch(() => {})
      .finally(() => setLoadingRequests(false));
  }, []);

  const today = todayISO();
  const upcoming = bookings
    .filter((b) => b.status === "CONFIRMED" && b.bookingDate.slice(0, 10) >= today)
    .sort((a, b) =>
      `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`),
    );
  const nextGame = upcoming[0];
  const needsPayment = bookings.filter(
    (b) =>
      b.status === "PENDING" &&
      !b.isHoldExpired &&
      (b.bookingType !== "SPLIT" || b.splitStatus === "READY_FOR_PAYMENT") &&
      b.myShareStatus !== "PAID",
  );

  const subtitle = [
    nextGame
      ? `You play ${nextGame.bookingDate.slice(0, 10) === today ? "today" : shortDate(nextGame.bookingDate)}`
      : null,
    requests.length > 0
      ? `${requests.length} player${requests.length === 1 ? "" : "s"} want${requests.length === 1 ? "s" : ""} to play with you`
      : null,
  ]
    .filter(Boolean)
    .join(", and ");

  const handleRequest = async (r: ReceivedFriendRequest, action: "accept" | "decline") => {
    setReqState((s) => ({ ...s, [r.id]: "working" }));
    try {
      if (action === "accept") {
        await acceptFriendRequest(r.id);
        toast.success(`You and ${r.sender.playerProfile?.displayName || r.sender.name} are now friends`);
      } else {
        await declineFriendRequest(r.id);
      }
      setRequests((list) => list.filter((x) => x.id !== r.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the request");
      setReqState((s) => {
        const next = { ...s };
        delete next[r.id];
        return next;
      });
    }
  };

  const handleAddFriend = async (player: PlayerSearchResult) => {
    setFriendState((s) => ({ ...s, [player.id]: "sending" }));
    try {
      const result = await sendFriendRequest(player.id);
      toast.success(result?.message || `Friend request sent to ${player.displayName}`);
      setFriendState((s) => ({ ...s, [player.id]: "sent" }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send friend request");
      setFriendState((s) => {
        const next = { ...s };
        delete next[player.id];
        return next;
      });
    }
  };

  const handleSearch = async (e: React.FormEvent<HTMLFormElement>) => {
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
      setSearchError(e instanceof Error ? e.message : "Failed to search players");
      setPlayers([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <RequireRole role="PLAYER">
      <div className="page">
        {/* Salam header */}
        <div className="flex items-end justify-between gap-6 border-b border-line pb-6">
          <div>
            <h1 className="page-title">Salam, {firstName}</h1>
            {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}.</p>}
          </div>
          <RacketBuddy className="hidden h-24 w-auto shrink-0 text-ink sm:block" />
        </div>

        {/* Next game + play requests */}
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          {/* Next game card */}
          <div className="flex flex-col justify-between rounded-3xl bg-forest p-6 text-white sm:p-8">
            {loadingBookings ? (
              <div className="h-32 animate-pulse rounded-2xl bg-white/10" />
            ) : nextGame ? (
              <>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
                    {nextGame.bookingDate.slice(0, 10) === today ? "Today" : shortDate(nextGame.bookingDate)},{" "}
                    {format12h(nextGame.startTime)}
                  </p>
                  <h2 className="mt-2 font-heading text-4xl font-extrabold leading-[0.95] tracking-tight">
                    {nextGame.venueName}
                  </h2>
                  <p className="mt-2 text-sm text-white/75">
                    {nextGame.sport} · {nextGame.courtName}
                    {nextGame.bookingType === "SPLIT" ? " · split booking" : ""}
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Link href={`/venue/${nextGame.venueId}`} className="btn-accent">
                    Venue details
                  </Link>
                  <Link
                    href="/account?tab=bookings"
                    className="btn-outline border-white/30 text-white hover:border-white hover:bg-white/10 hover:text-white"
                  >
                    All my bookings
                  </Link>
                </div>
              </>
            ) : needsPayment.length > 0 ? (
              <>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime">
                    Payment pending
                  </p>
                  <h2 className="mt-2 font-heading text-4xl font-extrabold leading-[0.95] tracking-tight">
                    {needsPayment[0].venueName}
                  </h2>
                  <p className="mt-2 text-sm text-white/75">
                    {shortDate(needsPayment[0].bookingDate)} · {format12h(needsPayment[0].startTime)} ·{" "}
                    {needsPayment[0].courtName}
                  </p>
                </div>
                <div className="mt-6">
                  <Link href={`/checkout?bookingId=${needsPayment[0].id}`} className="btn-accent">
                    Pay{needsPayment[0].amountPKR ? ` your Rs ${needsPayment[0].amountPKR.toLocaleString()}` : " now"}
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
                    No game booked
                  </p>
                  <h2 className="mt-2 font-heading text-4xl font-extrabold leading-[0.95] tracking-tight">
                    Khellu is bored —
                    <br />
                    book a court!
                  </h2>
                </div>
                <div className="mt-6">
                  <Link href="/venues" className="btn-accent">Book a court</Link>
                </div>
              </>
            )}
          </div>

          {/* Want to play with you */}
          <div>
            <h2 className="section-title">Want to play with you</h2>
            {loadingRequests ? (
              <div className="mt-4 h-24 animate-pulse rounded-2xl bg-mist" />
            ) : requests.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-mist/70 px-4 py-3 text-sm text-muted">
                No new requests. Search players below and send one yourself.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {requests.map((r) => {
                  const p = r.sender.playerProfile;
                  const name = p?.displayName || r.sender.name;
                  const state = reqState[r.id];
                  return (
                    <li key={r.id} className="flex items-center gap-3 py-3">
                      {p?.profilePicture ? (
                        <img src={p.profilePicture} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime font-heading text-lg font-extrabold text-coal">
                          {name.charAt(0)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{name}</p>
                        <p className="truncate text-xs text-muted">
                          {p?.city || "Wants to be your friend"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRequest(r, "accept")}
                        disabled={!!state}
                        className="btn-outline px-4 py-1.5 text-xs"
                      >
                        {state === "working" ? "…" : "Accept"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequest(r, "decline")}
                        disabled={!!state}
                        aria-label={`Decline ${name}`}
                        className="btn-ghost px-3 py-1.5 text-xs"
                      >
                        ✕
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Find players */}
        <section id="find-players" className="mt-10 scroll-mt-24 rounded-3xl bg-mist p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-md">
              <h2 className="font-heading text-3xl font-extrabold leading-[0.95] tracking-tight text-ink sm:text-4xl">
                Need a partner
                <br />
                or an opponent?
              </h2>
              <p className="mt-3 text-sm text-muted">
                Search by display name, open a player&apos;s card or add them as a friend.
              </p>
              <div className="mt-4">
                <RequestToPlay />
              </div>
            </div>

            <form onSubmit={handleSearch} className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-md">
              <input
                type="text"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder="Try Hamza or Sana…"
                aria-label="Search players by name"
                className="input bg-sand"
              />
              <button type="submit" disabled={searching} className="btn-primary shrink-0">
                {searching ? "Searching…" : "Search"}
              </button>
            </form>
          </div>

          {searchError && <p className="mt-4 text-sm text-danger">{searchError}</p>}

          {hasSearched && !searching && !searchError && (
            <div className="mt-6 border-t border-line pt-5">
              <h3 className="eyebrow">Search results</h3>
              {players.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No players found with that name.</p>
              ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {players.map((player) => {
                    const state = friendState[player.id];
                    return (
                      <li key={player.id} className="flex items-center gap-3 rounded-2xl border border-line bg-sand p-3">
                        <Link href={`/players/${player.id}`} className="group flex min-w-0 flex-1 items-center gap-3">
                          {player.profilePicture ? (
                            <img
                              src={player.profilePicture}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-lime"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime font-heading text-lg font-extrabold text-coal">
                              {player.displayName.charAt(0)}
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-ink group-hover:underline">
                              {player.displayName}
                            </span>
                            <span className="block truncate text-xs text-muted">
                              {[player.city, player.skillLevel?.toLowerCase()].filter(Boolean).join(" · ") ||
                                "View profile"}
                            </span>
                          </span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleAddFriend(player)}
                          disabled={!!state}
                          className={`shrink-0 px-4 py-2 text-xs ${
                            state === "sent" ? "btn-outline disabled:opacity-100" : "btn-primary"
                          }`}
                        >
                          {state === "sending" ? "Sending…" : state === "sent" ? "Request sent" : "Add friend"}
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
        <div className="mb-5 mt-12 flex items-end justify-between gap-4">
          <h2 className="page-title text-3xl sm:text-4xl">Courts you&apos;ll like</h2>
          {!loadingVenues && !venueError && venues.length > 0 && (
            <span className="chip">{venues.length} {venues.length === 1 ? "venue" : "venues"}</span>
          )}
        </div>

        {loadingVenues && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-mist" />
            ))}
          </div>
        )}

        {venueError && <p className="text-sm text-danger">{venueError}</p>}

        {!loadingVenues && !venueError && venues.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <p className="font-heading text-xl font-extrabold tracking-tight text-ink">No venues yet</p>
            <p className="mt-2 text-sm text-muted">Check back soon — new courts are being added.</p>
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
              <div className="absolute inset-0 bg-gradient-to-t from-coal/80 via-coal/20 to-transparent" />
              <span className="absolute left-4 top-4 inline-flex items-center rounded-pill bg-white/90 px-3 py-1 text-xs font-semibold text-coal">
                {v.city}
              </span>
              <div className="relative p-5 text-white">
                <h2 className="font-heading text-2xl font-extrabold leading-[0.95] tracking-tight">
                  {v.venueName}
                </h2>
                <p className="mt-1.5 line-clamp-1 text-sm text-white/70">{v.address}</p>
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
                  <Link href={`/venue/${v.id}`} className="btn-accent px-4 py-2">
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
