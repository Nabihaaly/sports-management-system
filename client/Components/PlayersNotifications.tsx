
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";

import {
  getReceivedFriendRequests,
  acceptFriendRequest,
  declineFriendRequest,
  ReceivedFriendRequest,
} from "../services/playerProfile";

import {
  getSplitInvitations,
  acceptSplitInvitation,
  declineSplitInvitation,
} from "../services/playerDashboard";

import { getWatchableStreams, hostName, liveSince, LiveStream } from "../services/live";

import {
  getTournamentNotifications,
  markTournamentNotificationsSeen,
  TournamentNotifications,
} from "../services/Tournaments";
import {
  getRewardNotifications,
  markRewardNotificationsSeen,
  RewardNotice,
} from "../services/rewards";

const EMPTY_TOURNAMENT_NOTICES: TournamentNotifications = {
  awaitingPayment: [],
  rejected: [],
  expired: [],
};

const minutesLeft = (deadline: string) =>
  Math.max(0, Math.ceil((new Date(deadline).getTime() - Date.now()) / 60000));

type SplitInvitation = {
  bookingId: string;
  creatorName: string;
  amountPKR: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  courtName: string;
  venueName: string;
  address: string;
  city: string;
  invitationExpiresAt: string;
};

export default function PlayersNotifications() {
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  // "live now" is info-only: once the dropdown was opened, those stop counting
  // in the badge (the list still shows them).
  const seenLiveBadge = useRef<Set<string>>(new Set());

  // Existing friend request state
  const [friendRequests, setFriendRequests] = useState<
    ReceivedFriendRequest[]
  >([]);

  // Split booking invitation state
  const [splitInvitations, setSplitInvitations] = useState<
    SplitInvitation[]
  >([]);

  // Friends who are live right now (FR-12: friends get told when a player goes live)
  const [liveFriends, setLiveFriends] = useState<LiveStream[]>([]);
  const seenLive = useRef<Set<string> | null>(null);

  // Tournament offer notices, built by the server from offer/booking records
  const [tournamentNotices, setTournamentNotices] =
    useState<TournamentNotifications>(EMPTY_TOURNAMENT_NOTICES);

  // Rejected/expired notices the player has now read in the open dropdown.
  // They stay visible until the dropdown closes, then disappear.
  const readNoticeIds = useRef<Set<string>>(new Set());
  const isOpenRef = useRef(false);

  // Reward notices ("You earned 15 points", "You reached Silver level").
  // Same rule: shown for 24 hours or until read in the open dropdown.
  const [rewardNotices, setRewardNotices] = useState<RewardNotice[]>([]);
  const readRewardIds = useRef<Set<string>>(new Set());

  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Loaded on its own so a problem here never hides the other notifications.
  // Each load replaces the list, so a refresh never duplicates entries.
  // markAsRead: the dropdown is open, so the player is reading them now.
  const loadTournamentNotices = async (markAsRead = false) => {
    try {
      const notices = await getTournamentNotifications();
      setTournamentNotices(notices);

      if (markAsRead) {
        const ids = [...notices.rejected, ...notices.expired].map(
          (notice) => notice.offerId
        );

        if (ids.length > 0) {
          ids.forEach((id) => readNoticeIds.current.add(id));
          await markTournamentNotificationsSeen(ids);
        }
      }
    } catch (err) {
      console.error("Error loading tournament notifications:", err);
    }
  };

  // Loaded on its own (runs after the tournament notices, so the two
  // never compete for a database connection).
  const loadRewardNotices = async (markAsRead = false) => {
    try {
      const { notices } = await getRewardNotifications();
      setRewardNotices(notices);

      if (markAsRead && notices.length > 0) {
        const ids = notices.map((notice) => notice.id);
        ids.forEach((id) => readRewardIds.current.add(id));
        await markRewardNotificationsSeen(ids);
      }
    } catch (err) {
      console.error("Error loading reward notifications:", err);
    }
  };

  const loadNotifications = async () => {
    setLoading(true);
    setError("");

    loadTournamentNotices(true).then(() => loadRewardNotices(true));

    try {
      const [friendResult, invitationResult] = await Promise.all([
        getReceivedFriendRequests(),
        getSplitInvitations(),
      ]);

      // Existing friend requests
      setFriendRequests(friendResult.requests || []);

      // Split invitations are returned as flat objects inside invitations.
      // The backend does not return invitationStatus, so do not filter by it.
      setSplitInvitations(invitationResult.invitations || []);
    } catch (err) {
      console.error("Error loading notifications:", err);
      setError("Unable to load notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Check every 30 seconds if a friend went live. A new stream shows a toast once.
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const streams = (await getWatchableStreams()).filter((s) => s.isFriend);
        if (cancelled) return;
        const first = seenLive.current === null;
        const seen = seenLive.current ?? new Set<string>();
        for (const s of streams) {
          if (!seen.has(s.id) && !first) toast(`${hostName(s)} is live now`, { icon: "🔴" });
          seen.add(s.id);
        }
        seenLive.current = seen;
        setLiveFriends(streams);
      } catch {
        /* live is optional here — keep the bell working */
      }
    };
    check();
    const timer = setInterval(check, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Load tournament notices on mount (and every minute) so the bell's
  // count includes them even before the dropdown is opened.
  useEffect(() => {
    loadTournamentNotices().then(() => loadRewardNotices());
    const timer = setInterval(() => {
      // Don't swap the list while the player is reading it.
      if (!isOpenRef.current) {
        loadTournamentNotices().then(() => loadRewardNotices());
      }
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // When the dropdown closes, drop the notices that were read.
  useEffect(() => {
    isOpenRef.current = isOpen;

    if (!isOpen && readNoticeIds.current.size > 0) {
      const read = readNoticeIds.current;
      setTournamentNotices((previous) => ({
        ...previous,
        rejected: previous.rejected.filter((n) => !read.has(n.offerId)),
        expired: previous.expired.filter((n) => !read.has(n.offerId)),
      }));
      readNoticeIds.current = new Set();
    }

    if (!isOpen && readRewardIds.current.size > 0) {
      const read = readRewardIds.current;
      setRewardNotices((previous) => previous.filter((n) => !read.has(n.id)));
      readRewardIds.current = new Set();
    }
  }, [isOpen]);

  // Load notifications whenever the dropdown is opened.
  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen]);

  // Opened -> current "live now" entries count as seen for the badge.
  useEffect(() => {
    if (isOpen) {
      liveFriends.forEach((s) => seenLiveBadge.current.add(s.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, liveFriends.length]);

  // Close on outside click / Esc — standard dropdown behavior.
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  // Accept an existing friend request
  const handleAcceptFriendRequest = async (requestId: string) => {
    try {
      setProcessingId(requestId);

      await acceptFriendRequest(requestId);

      setFriendRequests((previous) =>
        previous.filter((request) => request.id !== requestId)
      );
    } catch (err) {
      console.error("Error accepting friend request:", err);
      toast.error("Could not accept friend request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  // Decline an existing friend request
  const handleDeclineFriendRequest = async (requestId: string) => {
    try {
      setProcessingId(requestId);

      await declineFriendRequest(requestId);

      setFriendRequests((previous) =>
        previous.filter((request) => request.id !== requestId)
      );
    } catch (err) {
      console.error("Error declining friend request:", err);
      toast.error("Could not decline friend request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  // Accept a split booking invitation
  const handleAcceptSplitInvitation = async (bookingId: string) => {
    try {
      setProcessingId(bookingId);

      await acceptSplitInvitation(bookingId);

      setSplitInvitations((previous) =>
        previous.filter((invitation) => invitation.bookingId !== bookingId)
      );

      toast.success("Split booking invitation accepted!");
    } catch (err) {
      console.error("Error accepting split invitation:", err);
      toast.error("Could not accept invitation. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  // Decline a split booking invitation
  const handleDeclineSplitInvitation = async (bookingId: string) => {
    try {
      setProcessingId(bookingId);

      await declineSplitInvitation(bookingId);

      setSplitInvitations((previous) =>
        previous.filter((invitation) => invitation.bookingId !== bookingId)
      );

      toast.success("Split booking invitation declined.");
    } catch (err) {
      console.error("Error declining split invitation:", err);
      toast.error("Could not decline invitation. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const tournamentNoticeCount =
    tournamentNotices.awaitingPayment.length +
    tournamentNotices.rejected.length +
    tournamentNotices.expired.length;

  const unseenLive = liveFriends.filter((s) => !seenLiveBadge.current.has(s.id)).length;
  const totalNotifications =
    friendRequests.length +
    splitInvitations.length +
    unseenLive +
    tournamentNoticeCount +
    rewardNotices.length;

  // Shake the bell whenever the badge count goes up (new notification).
  const prevCount = useRef(totalNotifications);
  const [ring, setRing] = useState(false);
  useEffect(() => {
    if (totalNotifications > prevCount.current) {
      setRing(true);
      const t = setTimeout(() => setRing(false), 900);
      prevCount.current = totalNotifications;
      return () => clearTimeout(t);
    }
    prevCount.current = totalNotifications;
  }, [totalNotifications]);

  return (
    <div className="relative" ref={panelRef}>
      {/* Notification bell button */}
      <button
        type="button"
        onClick={() => setIsOpen((previous) => !previous)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-pill text-muted transition hover:bg-mist hover:text-ink"
        aria-label="Notifications"
        aria-expanded={isOpen}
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
          className={ring ? "bell-ring" : undefined}
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>

        {totalNotifications > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-lime px-1 text-[11px] font-bold text-coal">
            {totalNotifications}
          </span>
        )}
      </button>

      {/* Notification dropdown */}
      {isOpen && (
        <div className="absolute right-0 z-50 mt-3 w-[22rem] max-w-[calc(100vw-2rem)] rounded-3xl border border-line bg-sand p-4 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow">Notifications</p>
              <h3 className="mt-1 font-heading text-xl font-black uppercase tracking-tight text-ink">
                What&apos;s new
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
              className="btn-ghost h-8 w-8 px-0 text-lg"
            >
              ×
            </button>
          </div>

          <div className="max-h-[28rem] overflow-y-auto">
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-mist" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-danger-soft p-4 text-center">
              <p className="text-sm text-danger">{error}</p>

              <button
                type="button"
                onClick={loadNotifications}
                className="btn-outline mt-3 px-4 py-1.5 text-xs"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {/* FRIENDS WHO ARE LIVE */}
              {liveFriends.length > 0 && (
                <div className="mb-5">
                  <h4 className="label">Live now</h4>

                  <div className="space-y-2">
                    {liveFriends.map((s) => (
                      <Link
                        key={s.id}
                        href={`/live/${s.id}`}
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-3 rounded-2xl bg-forest p-3 text-white transition hover:bg-forest-deep"
                      >
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-pill bg-danger px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sand" /> Live
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{hostName(s)}</span>
                          <span className="block truncate text-xs text-white/70">
                            {s.title} · {liveSince(s.startedAt)}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-lime">Watch</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* REWARDS */}
              {rewardNotices.length > 0 && (
                <div className="mb-5">
                  <h4 className="label">Rewards</h4>

                  <div className="space-y-3">
                    {rewardNotices.map((notice) => (
                      <Link
                        key={`reward-${notice.id}`}
                        href="/player/rewards"
                        onClick={() => setIsOpen(false)}
                        className={`block rounded-2xl p-3 transition ${
                          notice.type === "TIER_UP"
                            ? "bg-forest text-white hover:opacity-95"
                            : "bg-mist/60 hover:bg-mist"
                        }`}
                      >
                        {notice.type === "TIER_UP" ? (
                          <p className="text-sm">
                            🏆{" "}
                            <span className="font-semibold text-lime">
                              You reached {notice.tierLabel} level!
                            </span>
                          </p>
                        ) : (
                          <p className="text-sm text-ink">
                            ⭐ You earned{" "}
                            <span className="font-semibold">
                              {notice.points} points
                            </span>
                          </p>
                        )}
                        <p
                          className={`mt-1 text-xs ${
                            notice.type === "TIER_UP"
                              ? "text-white/70"
                              : "text-muted"
                          }`}
                        >
                          {notice.type === "TIER_UP"
                            ? "You now earn more points per booking."
                            : `For your ${notice.reason.toLowerCase()}`}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* TOURNAMENT OFFERS */}
              {tournamentNoticeCount > 0 && (
                <div className="mb-5">
                  <h4 className="label">Tournament offers</h4>

                  <div className="space-y-3">
                    {tournamentNotices.awaitingPayment.map((notice) => (
                      <div
                        key={`pay-${notice.bookingId}`}
                        className="rounded-2xl bg-forest p-3 text-white"
                      >
                        <p className="text-sm">
                          <span className="font-semibold text-lime">
                            Offer accepted!
                          </span>{" "}
                          Pay for{" "}
                          <span className="font-semibold">{notice.title}</span>{" "}
                          at {notice.venueName}.
                        </p>
                        <p className="mt-1 text-xs text-white/70">
                          Rs. {notice.totalPricePKR.toLocaleString()} ·{" "}
                          {notice.tournamentDate} · {notice.startTime} –{" "}
                          {notice.endTime}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <span className="text-xs text-white/70">
                            {minutesLeft(notice.paymentExpiresAt)} min left
                          </span>
                          <Link
                            href="/player/tournaments/offers"
                            onClick={() => setIsOpen(false)}
                            className="btn-accent px-3 py-1.5 text-xs"
                          >
                            Pay Now
                          </Link>
                        </div>
                      </div>
                    ))}

                    {tournamentNotices.rejected.map((notice) => (
                      <Link
                        key={`rejected-${notice.offerId}`}
                        href="/player/tournaments/offers"
                        onClick={() => setIsOpen(false)}
                        className="block rounded-2xl bg-mist/60 p-3 transition hover:bg-mist"
                      >
                        <p className="text-sm text-ink">
                          Your offer of Rs.{" "}
                          {notice.proposedPricePKR.toLocaleString()} for{" "}
                          <span className="font-semibold">{notice.title}</span>{" "}
                          was rejected.
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {notice.venueName} · {notice.tournamentDate}
                        </p>
                      </Link>
                    ))}

                    {tournamentNotices.expired.map((notice) => (
                      <Link
                        key={`expired-${notice.offerId}`}
                        href="/player/tournaments/offers"
                        onClick={() => setIsOpen(false)}
                        className="block rounded-2xl bg-mist/60 p-3 transition hover:bg-mist"
                      >
                        <p className="text-sm text-ink">
                          Payment time ran out for{" "}
                          <span className="font-semibold">{notice.title}</span>.
                          The tournament is no longer reserved for you.
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {notice.venueName} · {notice.tournamentDate}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* SPLIT BOOKING INVITATIONS */}
              {splitInvitations.length > 0 && (
                <div className="mb-5">
                  <h4 className="label">
                    Split invitations
                  </h4>

                  <div className="space-y-3">
                    {splitInvitations.map((invitation) => (
                      <div
                        key={invitation.bookingId}
                        className="rounded-2xl bg-mist/60 p-3"
                      >
                        <p className="text-sm text-ink">
                          <span className="font-semibold">{invitation.creatorName}</span>{" "}
                          invited you to split a booking
                        </p>

                        <div className="mt-2 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-heading text-base font-extrabold uppercase tracking-tight text-ink">
                              {invitation.venueName}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {invitation.courtName}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="eyebrow">Your share</p>
                            <p className="font-heading text-base font-black text-ink">
                              Rs. {invitation.amountPKR}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span className="chip">{invitation.bookingDate}</span>
                          <span className="chip">
                            {invitation.startTime} – {invitation.endTime}
                          </span>
                        </div>

                        <p className="mt-2 line-clamp-1 text-xs text-muted">
                          {invitation.address}, {invitation.city}
                        </p>

                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            disabled={processingId === invitation.bookingId}
                            onClick={() =>
                              handleAcceptSplitInvitation(
                                invitation.bookingId
                              )
                            }
                            className="btn-accent flex-1 px-3 py-1.5 text-xs"
                          >
                            {processingId === invitation.bookingId
                              ? "Please wait..."
                              : "Accept"}
                          </button>

                          <button
                            type="button"
                            disabled={processingId === invitation.bookingId}
                            onClick={() =>
                              handleDeclineSplitInvitation(
                                invitation.bookingId
                              )
                            }
                            className="btn-ghost flex-1 px-3 py-1.5 text-xs"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FRIEND REQUESTS */}
              {friendRequests.length > 0 && (
                <div>
                  <h4 className="label">
                    Friend requests
                  </h4>

                  <div className="space-y-3">
                    {friendRequests.map((request) => {
                      const sender = request.sender;
                      const profile = sender.playerProfile;

                      const displayName =
                        profile?.displayName || sender.name;

                      return (
                        <div
                          key={request.id}
                          className="flex items-center gap-3 rounded-2xl bg-mist/60 p-3"
                        >
                          {profile?.profilePicture ? (
                            <img
                              src={profile.profilePicture}
                              alt={displayName}
                              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-lime"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest font-heading text-base font-black text-white ring-2 ring-lime">
                              {displayName?.charAt(0)?.toUpperCase() || "U"}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink">
                              {displayName}
                            </p>

                            <p className="text-xs text-muted">
                              {profile?.city || "Friend request"}
                            </p>

                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                disabled={processingId === request.id}
                                onClick={() =>
                                  handleAcceptFriendRequest(request.id)
                                }
                                className="btn-accent px-3 py-1.5 text-xs"
                              >
                                Accept
                              </button>

                              <button
                                type="button"
                                disabled={processingId === request.id}
                                onClick={() =>
                                  handleDeclineFriendRequest(request.id)
                                }
                                className="btn-ghost px-3 py-1.5 text-xs"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* NO NOTIFICATIONS */}
              {friendRequests.length === 0 &&
                splitInvitations.length === 0 &&
                liveFriends.length === 0 &&
                tournamentNoticeCount === 0 &&
                rewardNotices.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-line p-6 text-center">
                    <p className="font-heading text-base font-black uppercase tracking-tight text-ink">
                      All caught up
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      No new notifications.
                    </p>
                  </div>
                )}
            </>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
