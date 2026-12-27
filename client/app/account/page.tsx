"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import RequireRole from "@/Components/RequireRole";
import FriendsList from "@/Components/FriendsList";
import ProfileSection from "@/Components/ProfileSection";
import Signout from "@/Components/Signout";
import { useSports } from "@/Context/SportsContext";
import { authClient } from "@/lib/auth-client";
import { getMyBookings } from "@/services/playerDashboard";
import { getProfile, PlayerProfile } from "@/services/playerProfile";
import { getMyRewards } from "@/services/rewards";
import { getAcceptedFriends } from "@/services/playerDashboard";
import { format12h, nowHM, shortDate, todayISO } from "@/lib/dates";

// ---------- Types ----------

type MyBooking = {
  id: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  bookingType: "SINGLE" | "SPLIT";
  splitStatus: "INVITING" | "READY_FOR_PAYMENT" | null;
  isHoldExpired: boolean;
  bookingDate: string;
  startTime: string;
  endTime: string;
  venueId: string;
  venueName: string;
  city: string;
  courtName: string;
  sport: string;
  amountPKR: number;
  rewardDiscountPKR: number;
  myShareStatus: "PENDING" | "PAID" | null;
  isCreator: boolean;
};

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "bookings", label: "My bookings" },
  { id: "profile", label: "Profile" },
  { id: "friends", label: "Friends" },
  { id: "settings", label: "Settings" },
] as const;

type TabId = (typeof TABS)[number]["id"];

// Is this booking still ahead of us (Pakistan time)?
const isUpcoming = (b: MyBooking) => {
  const today = todayISO();
  return b.bookingDate > today || (b.bookingDate === today && b.endTime > nowHM());
};

// One status badge per booking, in plain words.
const BookingBadge = ({ b }: { b: MyBooking }) => {
  if (b.status === "CANCELLED") return <span className="badge-danger">Cancelled</span>;
  if (b.status === "CONFIRMED")
    return isUpcoming(b) ? (
      <span className="badge-success">Confirmed</span>
    ) : (
      <span className="chip">Played</span>
    );
  if (b.isHoldExpired) return <span className="chip">Expired</span>;
  if (b.bookingType === "SPLIT" && b.splitStatus === "INVITING")
    return <span className="badge-warning">Waiting for friends</span>;
  if (b.bookingType === "SPLIT" && b.myShareStatus === "PAID")
    return <span className="badge-warning">Waiting for others to pay</span>;
  return <span className="badge-warning">Payment pending</span>;
};

const BookingRow = ({ b }: { b: MyBooking }) => {
  const payable =
    b.status === "PENDING" &&
    !b.isHoldExpired &&
    (b.bookingType === "SINGLE" ||
      (b.splitStatus === "READY_FOR_PAYMENT" && b.myShareStatus !== "PAID"));

  return (
    <li className="card flex flex-wrap items-center gap-4 p-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/venue/${b.venueId}`}
            className="truncate font-heading text-base font-extrabold uppercase tracking-tight text-ink underline-offset-4 hover:underline"
            title={`Open ${b.venueName}`}
          >
            {b.venueName}
          </Link>
          <BookingBadge b={b} />
        </div>
        <p className="mt-0.5 text-xs text-muted">
          {b.courtName} · {b.sport} · {b.city}
        </p>
        <p className="mt-1 text-sm text-ink">
          {shortDate(b.bookingDate)} · {format12h(b.startTime)} – {format12h(b.endTime)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3 text-right">
        <div>
          <p className="font-heading text-lg font-black leading-none text-ink">
            Rs {Math.max(0, b.amountPKR - b.rewardDiscountPKR).toLocaleString()}
          </p>
          {b.bookingType === "SPLIT" && <p className="text-[11px] text-muted">your share</p>}
        </div>
        {payable && (
          <Link href={`/checkout?bookingId=${b.id}`} className="btn-accent px-4 py-2 text-xs">
            Pay
          </Link>
        )}
      </div>
    </li>
  );
};

// ---------- Tabs ----------

const OverviewTab = ({
  profile,
  bookings,
  points,
  friendCount,
  goTo,
}: {
  profile: PlayerProfile | null;
  bookings: MyBooking[];
  points: number | null;
  friendCount: number | null;
  goTo: (t: TabId) => void;
}) => {
  const upcoming = bookings.filter((b) => b.status === "CONFIRMED" && isUpcoming(b));
  const held = bookings.filter((b) => b.status === "PENDING" && !b.isHoldExpired);
  const next = [...upcoming].sort((a, b) =>
    `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`),
  )[0];

  const stats = [
    { value: upcoming.length, label: "upcoming bookings", tab: "bookings" as TabId },
    { value: held.length, label: "held / unpaid slots", tab: "bookings" as TabId },
    { value: points ?? "–", label: "reward points", href: "/player/rewards" },
    { value: friendCount ?? "–", label: "friends", tab: "friends" as TabId },
  ];

  return (
    <div className="space-y-5">
      {/* Who am I */}
      <div className="card flex flex-wrap items-center gap-4 p-5">
        {profile?.profilePicture ? (
          <img src={profile.profilePicture} alt="" className="h-16 w-16 rounded-full object-cover ring-4 ring-lime" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-forest font-heading text-2xl font-black text-lime ring-4 ring-lime">
            {profile?.displayName?.charAt(0).toUpperCase() || "?"}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-2xl font-black uppercase tracking-tight text-ink">
            {profile?.displayName || "Finish your profile"}
          </p>
          <p className="text-sm text-muted">
            {profile
              ? [profile.city, profile.skillLevel].filter(Boolean).join(" · ")
              : "Other players can find you once your profile is saved."}
          </p>
        </div>
        <button type="button" onClick={() => goTo("profile")} className="btn-outline shrink-0">
          {profile ? "Edit profile" : "Create profile"}
        </button>
      </div>

      {/* Numbers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) =>
          s.href ? (
            <Link key={s.label} href={s.href} className="card p-4 transition hover:border-ink">
              <p className="font-heading text-3xl font-black text-ink">{s.value}</p>
              <p className="mt-1 text-xs text-muted">{s.label}</p>
            </Link>
          ) : (
            <button
              key={s.label}
              type="button"
              onClick={() => goTo(s.tab!)}
              className="card p-4 text-left transition hover:border-ink"
            >
              <p className="font-heading text-3xl font-black text-ink">{s.value}</p>
              <p className="mt-1 text-xs text-muted">{s.label}</p>
            </button>
          ),
        )}
      </div>

      {/* Next game */}
      <div className="card-dark p-5">
        <p className="eyebrow text-lime">Next game</p>
        {next ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-heading text-2xl font-black uppercase tracking-tight text-white">
                {next.venueName}
              </p>
              <p className="mt-1 text-sm text-white/70">
                {next.courtName} · {shortDate(next.bookingDate)} · {format12h(next.startTime)} –{" "}
                {format12h(next.endTime)}
              </p>
            </div>
            <Link href={`/venue/${next.venueId}`} className="btn-accent px-4 py-2 text-xs">
              Venue page
            </Link>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/70">Nothing booked yet. Your next match is waiting.</p>
            <Link href="/venues" className="btn-accent px-4 py-2 text-xs">
              Find a court
            </Link>
          </div>
        )}
      </div>

      {/* Unpaid holds that still need action */}
      {held.length > 0 && (
        <div>
          <h3 className="section-title">Needs payment</h3>
          <ul className="mt-3 space-y-3">
            {held.map((b) => (
              <BookingRow key={b.id} b={b} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

const FILTERS = ["Upcoming", "Past", "Cancelled", "All"] as const;

const BookingsTab = ({ bookings }: { bookings: MyBooking[] }) => {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Upcoming");

  const shown = useMemo(() => {
    if (filter === "All") return bookings;
    if (filter === "Cancelled") return bookings.filter((b) => b.status === "CANCELLED");
    if (filter === "Upcoming")
      return bookings.filter(
        (b) => b.status !== "CANCELLED" && isUpcoming(b) && !(b.status === "PENDING" && b.isHoldExpired),
      );
    // Past: played games, expired holds, everything already behind us
    return bookings.filter(
      (b) => b.status !== "CANCELLED" && (!isUpcoming(b) || (b.status === "PENDING" && b.isHoldExpired)),
    );
  }, [bookings, filter]);

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={filter === f ? "chip-active" : "chip hover:border-ink"}
          >
            {f}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-line p-10 text-center">
          <p className="font-heading text-xl font-black uppercase tracking-tight text-ink">
            No {filter.toLowerCase()} bookings
          </p>
          <p className="mt-2 text-sm text-muted">Book a court and it will show up here.</p>
          <Link href="/venues" className="btn-primary mt-5">
            Find a court
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((b) => (
            <BookingRow key={b.id} b={b} />
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">
        Need to cancel a confirmed booking? Contact the venue for now — in-app cancellation is coming.
      </p>
    </div>
  );
};

const SettingsTab = ({ email }: { email: string }) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [changing, setChanging] = useState(false);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) return void toast.error("New password must be at least 8 characters");
    if (newPassword !== confirm) return void toast.error("New passwords do not match");
    setChanging(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (error) throw new Error(error.message || "Could not change the password");
      toast.success("Password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change the password");
    } finally {
      setChanging(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-6">
        <h3 className="section-title">Account</h3>
        <p className="mt-2 text-sm text-muted">Signed in as</p>
        <p className="font-semibold text-ink">{email || "…"}</p>
      </div>

      <form onSubmit={changePassword} className="card space-y-4 p-6">
        <h3 className="section-title">Change password</h3>
        <div>
          <label htmlFor="pw-current" className="label">Current password</label>
          <input
            id="pw-current"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="input"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pw-new" className="label">New password</label>
            <input
              id="pw-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="pw-confirm" className="label">Repeat new password</label>
            <input
              id="pw-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="input"
            />
          </div>
        </div>
        <p className="text-xs text-muted">Changing your password signs you out on other devices.</p>
        <button type="submit" disabled={changing} className="btn-primary">
          {changing ? "Changing…" : "Change password"}
        </button>
      </form>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-6">
        <div>
          <h3 className="section-title">Log out</h3>
          <p className="mt-1 text-sm text-muted">Sign out of Khiladi No.1 on this device.</p>
        </div>
        <Signout />
      </div>
    </div>
  );
};

// ---------- Page ----------

const Account = () => {
  const params = useSearchParams();
  const { session } = useSports();

  const initial = (params.get("tab") as TabId) ?? "overview";
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === initial) ? initial : "overview");

  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [points, setPoints] = useState<number | null>(null);
  const [friendCount, setFriendCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [p, b, r, f] = await Promise.allSettled([
        getProfile(),
        getMyBookings(),
        getMyRewards(),
        getAcceptedFriends(),
      ]);
      if (cancelled) return;
      if (p.status === "fulfilled") setProfile(p.value.profile);
      if (b.status === "fulfilled") setBookings((b.value as { bookings: MyBooking[] }).bookings ?? []);
      else setError(b.reason instanceof Error ? b.reason.message : "Could not load your bookings");
      if (r.status === "fulfilled") setPoints(r.value.balance);
      if (f.status === "fulfilled")
        setFriendCount(((f.value as { friends?: unknown[] }).friends ?? []).length);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const goTo = (t: TabId) => {
    setTab(t);
    // Update the address without a Next.js navigation: a navigation remounts
    // the page (and its auth guard), which flashed users back to the home page.
    try {
      window.history.replaceState(null, "", `/account?tab=${t}`);
    } catch {
      /* address bar is cosmetic here */
    }
  };

  return (
    <div className="page">
      <div className="mb-8">
        <p className="eyebrow">Player</p>
        <h1 className="page-title mt-1">My account</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
        {/* Tabs: sidebar on desktop, chip row on mobile */}
        <nav aria-label="Account sections" className="lg:sticky lg:top-24">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible">
            {TABS.map((t) => (
              <li key={t.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => goTo(t.id)}
                  aria-current={tab === t.id ? "page" : undefined}
                  className={`w-full rounded-pill px-4 py-2 text-left text-sm font-semibold transition lg:rounded-2xl ${
                    tab === t.id ? "bg-ink text-white" : "text-muted hover:bg-mist hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          {error && tab !== "profile" && tab !== "settings" && (
            <p className="mb-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>
          )}

          {loading && tab !== "profile" && tab !== "settings" ? (
            <div className="space-y-4" aria-busy="true">
              <div className="h-28 animate-pulse rounded-3xl bg-mist" />
              <div className="h-48 animate-pulse rounded-3xl bg-mist" />
            </div>
          ) : (
            <>
              {tab === "overview" && (
                <OverviewTab
                  profile={profile}
                  bookings={bookings}
                  points={points}
                  friendCount={friendCount}
                  goTo={goTo}
                />
              )}
              {tab === "bookings" && <BookingsTab bookings={bookings} />}
              {tab === "profile" && <ProfileSection />}
              {tab === "friends" && (
                <div className="space-y-4">
                  <FriendsList />
                  <p className="text-xs text-muted">
                    Friend requests you receive appear in the notification bell on the Play page.
                  </p>
                </div>
              )}
              {tab === "settings" && <SettingsTab email={session?.user?.email ?? ""} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default function AccountPage() {
  return (
    <RequireRole role="PLAYER">
      <Suspense fallback={<div className="page"><div className="h-96 animate-pulse rounded-3xl bg-mist" /></div>}>
        <Account />
      </Suspense>
    </RequireRole>
  );
}
