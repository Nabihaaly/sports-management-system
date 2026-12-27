"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import DateStrip from "@/Components/DateStrip";
import { useSports } from "@/Context/SportsContext";
import { getCourtSlots, PublicCourt, Slot } from "@/services/publicVenues";
import {
  createBooking,
  createSplitBooking,
  getAcceptedFriends,
} from "@/services/playerDashboard";
import { addDays, format12h, lastBookableISO, nowHM, shortDate, todayISO, weekdayOf } from "@/lib/dates";

type Friend = {
  userId: string;
  name: string;
  displayName: string;
  profilePicture: string | null;
  city: string | null;
};

type Props = {
  courts: PublicCourt[];
  initialSport?: string;
  initialDate?: string;
  onCourtChange?: (court: PublicCourt) => void; // venue page shows this court's details / 3D
};

const MAX_SLOTS = 4; // most slots one player can pick in one go

const PERIODS = [
  { label: "Morning", from: 0, to: 12 },
  { label: "Afternoon", from: 12, to: 17 },
  { label: "Evening", from: 17, to: 21 },
  { label: "Night", from: 21, to: 24 },
];

// First open day (from `start`, within 8 weeks) for a court; falls back to `start`.
const firstOpenDate = (court: PublicCourt, start: string) => {
  const last = lastBookableISO();
  for (let i = 0; i < 56; i++) {
    const iso = addDays(start, i);
    if (iso > last) break;
    if (court.openDays.includes(weekdayOf(iso))) return iso;
  }
  return start;
};

// Book a slot on the venue page: sport → court → day → time → book.
// Anyone can look at free slots; only a logged-in player can book.
const BookingBox = ({ courts, initialSport, initialDate, onCourtChange }: Props) => {
  const router = useRouter();
  const { isLoggedIn, session, setshowsignin } = useSports();
  const isPlayer = isLoggedIn && session?.user.role === "PLAYER";

  const sports = useMemo(() => Array.from(new Set(courts.map((c) => c.sport))), [courts]);
  const [sport, setSport] = useState(
    initialSport && sports.includes(initialSport) ? initialSport : sports[0] ?? "",
  );
  const sportCourts = courts.filter((c) => c.sport === sport);

  const [courtId, setCourtId] = useState(sportCourts[0]?.id ?? "");
  const court = sportCourts.find((c) => c.id === courtId) ?? sportCourts[0];

  const today = todayISO();
  const [date, setDate] = useState(() => {
    const start =
      initialDate && initialDate >= today && initialDate <= lastBookableISO() ? initialDate : today;
    return court ? firstOpenDate(court, start) : start;
  });

  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState("");
  const [availableOnly, setAvailableOnly] = useState(true); // start with bookable times only
  // One or more slots on the same court and day. Each slot becomes its own booking
  // (the backend books one slot at a time); they are paid together at checkout.
  const [picked, setPicked] = useState<Slot[]>([]);

  const [mode, setMode] = useState<"SINGLE" | "SPLIT">("SINGLE");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [invited, setInvited] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Tell the page which court is selected (for its details / 3D view)
  useEffect(() => {
    if (court) onCourtChange?.(court);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [court?.id]);

  // Court changed → make sure the day is one this court is open on
  useEffect(() => {
    if (court && !court.openDays.includes(weekdayOf(date))) {
      setDate(firstOpenDate(court, date));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [court?.id]);

  // Load slots for the chosen court + day
  useEffect(() => {
    if (!court) return;
    let cancelled = false;
    setPicked([]);
    setSlotError("");
    setLoadingSlots(true);
    getCourtSlots(court.id, date)
      .then((data) => {
        if (!cancelled) setSlots(data.slots ?? []);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setSlots([]);
          setSlotError(e instanceof Error ? e.message : "Could not load slots");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [court?.id, date]); // eslint-disable-line react-hooks/exhaustive-deps

  // Friends are only needed for a split booking
  useEffect(() => {
    if (mode !== "SPLIT" || !isPlayer) return;
    let cancelled = false;
    setLoadingFriends(true);
    getAcceptedFriends()
      .then((data: { friends?: Friend[] }) => {
        if (!cancelled) setFriends(data.friends ?? []);
      })
      .catch(() => {
        if (!cancelled) setFriends([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFriends(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, isPlayer]);

  if (!court) {
    return (
      <div className="card">
        <p className="font-heading text-xl font-black uppercase text-ink">No courts open</p>
        <p className="mt-1 text-sm text-muted">This venue has no courts open for booking right now.</p>
      </div>
    );
  }

  // A slot that already started today can't be booked
  const currentTime = nowHM(); // Pakistan time, same clock the backend uses
  const isPast = (s: Slot) => date === today && s.startTime <= currentTime;
  const isFree = (s: Slot) => s.status === "AVAILABLE" && !isPast(s);

  const groups = PERIODS.map((p) => {
    const all = slots.filter((s) => {
      const h = Number(s.startTime.slice(0, 2));
      return h >= p.from && h < p.to;
    });
    return { ...p, all, open: all.filter(isFree).length };
  }).filter((g) => g.all.length > 0);

  const freeCount = slots.filter(isFree).length;
  const share = Math.ceil(court.pricePerSlotPKR / (invited.length + 1));
  const total = court.pricePerSlotPKR * Math.max(1, picked.length);

  const toggleSlot = (slot: Slot) => {
    const isPicked = picked.some((x) => x.id === slot.id);
    if (!isPicked && picked.length >= MAX_SLOTS) {
      toast.error(`You can pick up to ${MAX_SLOTS} slots at a time`);
      return;
    }
    const next = isPicked
      ? picked.filter((x) => x.id !== slot.id)
      : [...picked, slot].sort((a, b) => a.startTime.localeCompare(b.startTime));
    setPicked(next);
    // Split works for one slot at a time
    if (next.length > 1 && mode === "SPLIT") {
      setMode("SINGLE");
      setInvited([]);
    }
  };

  const pickSport = (s: string) => {
    setSport(s);
    const first = courts.find((c) => c.sport === s);
    if (first) setCourtId(first.id);
  };

  const askLogin = () => {
    toast("Log in first to book this court");
    setshowsignin(true);
  };

  const handleBook = async () => {
    if (!isLoggedIn) return askLogin();
    if (!isPlayer) return void toast.error("Only player accounts can book courts");
    if (picked.length === 0) return void toast.error("Pick a time slot first");
    if (mode === "SPLIT" && invited.length === 0) return void toast.error("Pick at least one friend to split with");

    setSubmitting(true);
    try {
      if (mode === "SPLIT") {
        await createSplitBooking({
          courtId: court.id,
          date,
          startTime: picked[0].startTime,
          invitedUserIds: invited,
        });
        toast.success("Invitations sent — the slot is held until your friends reply");
        setPicked([]);
        setInvited([]);
        setMode("SINGLE");
        // refresh so the slot shows as taken
        const data = await getCourtSlots(court.id, date);
        setSlots(data.slots ?? []);
        return;
      }

      // One booking per slot, one after another (each is held for 10 minutes).
      const ids: string[] = [];
      const failed: string[] = [];
      for (const slot of picked) {
        try {
          const booking = await createBooking({ courtId: court.id, date, startTime: slot.startTime });
          ids.push(booking.id);
        } catch {
          failed.push(format12h(slot.startTime));
        }
      }

      if (failed.length > 0) {
        toast.error(
          `${failed.join(", ")} ${failed.length === 1 ? "was" : "were"} just taken${ids.length ? " — the rest are held for you" : ""}`,
        );
      }

      if (ids.length === 0) {
        setPicked([]);
        const data = await getCourtSlots(court.id, date);
        setSlots(data.slots ?? []);
      } else if (ids.length === 1) {
        router.push(`/checkout?bookingId=${ids[0]}`);
      } else {
        router.push(`/checkout?bookingIds=${ids.join(",")}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the booking");
    } finally {
      setSubmitting(false);
    }
  };

  const chip = (active: boolean) => (active ? "chip-active" : "chip hover:border-ink");

  // Small numbered heading for each step
  const stepHead = (n: number, title: string) => (
    <div className="mb-3 flex items-center gap-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
        {n}
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
    </div>
  );

  const buttonLabel = submitting
    ? "Processing..."
    : picked.length === 0
      ? "Pick a start time"
      : mode === "SPLIT"
        ? "Send split invitations"
        : picked.length > 1
          ? `Continue with ${picked.length} slots`
          : "Continue to checkout";
  const buttonDisabled = picked.length === 0 || submitting || (mode === "SPLIT" && invited.length === 0);

  return (
    <section id="book" className="scroll-mt-24" aria-label="Book a slot">
      <p className="eyebrow">Book a slot</p>
      <h2 className="section-title mt-1">Pick your time</h2>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        {/* ---------- Steps ---------- */}
        <div className="card space-y-7">
          <div>
            {stepHead(1, "Sport")}
            <div className="flex flex-wrap gap-2">
              {sports.map((s) => (
                <button key={s} type="button" onClick={() => pickSport(s)} aria-pressed={sport === s} className={chip(sport === s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            {stepHead(2, "Court")}
            <div className="grid gap-2 sm:grid-cols-2">
              {sportCourts.map((c) => {
                const active = court.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCourtId(c.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                      active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{c.courtName}</span>
                      <span className={`block text-xs ${active ? "text-white/70" : "text-muted"}`}>
                        {c.courtType === "INDOOR" ? "Indoor" : "Outdoor"} · up to {c.maxPlayers} players
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-heading text-base font-black">
                        Rs {c.pricePerSlotPKR.toLocaleString()}
                      </span>
                      {c.discountPercent > 0 && (
                        <span className={`block text-[11px] font-semibold ${active ? "text-lime" : "text-success"}`}>
                          {c.discountPercent}% off
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            {stepHead(3, "Day")}
            <DateStrip
              key={court.id}
              value={date}
              onChange={setDate}
              isDisabled={(iso) => !court.openDays.includes(weekdayOf(iso))}
            />
          </div>

          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                4
              </span>
              <p className="text-sm font-semibold text-ink">
                Start time{" "}
                <span className="font-normal text-muted">
                  · {court.bookingDurationMinutes} min slots · pick one or more
                </span>
              </p>
              <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs font-medium text-muted">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Show available only
              </label>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <div key={i} className="h-11 animate-pulse rounded-2xl bg-mist" />
                ))}
              </div>
            ) : slotError ? (
              <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{slotError}</p>
            ) : groups.length === 0 ? (
              <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                No slots on {shortDate(date)}. Try another day.
              </p>
            ) : freeCount === 0 ? (
              <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                Fully booked on {shortDate(date)}. Try another day.
              </p>
            ) : (
              <div className="space-y-4">
                {groups.map((g) => {
                  const list = availableOnly ? g.all.filter(isFree) : g.all;
                  if (list.length === 0) return null;
                  return (
                    <div key={g.label} className="grid gap-2 sm:grid-cols-[6.5rem_1fr] sm:items-start">
                      <p className="flex items-baseline justify-between gap-2 pt-2.5 text-xs sm:block">
                        <span className="block font-semibold text-ink">{g.label}</span>
                        <span className="block text-muted">{g.open} open</span>
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {list.map((s) => {
                          const free = isFree(s);
                          const active = picked.some((x) => x.id === s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              disabled={!free || submitting}
                              onClick={() => toggleSlot(s)}
                              aria-pressed={active}
                              className={`rounded-2xl border px-2 py-2.5 text-sm font-semibold transition ${
                                active
                                  ? "border-ink bg-ink text-white"
                                  : free
                                    ? "border-line bg-white text-ink hover:border-ink"
                                    : "border-transparent bg-mist text-muted line-through"
                              }`}
                            >
                              {format12h(s.startTime)}
                              {!free && <span className="sr-only"> (not available)</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ---------- Your booking (summary) ---------- */}
        <aside className="overflow-hidden rounded-3xl border border-line bg-sand lg:sticky lg:top-24">
          <div className="bg-forest px-5 py-4 text-white">
            <p className="eyebrow text-lime">Your booking</p>
            <p className="mt-1 font-heading text-xl font-black uppercase leading-tight">{court.courtName}</p>
            <p className="text-xs text-white/70">{court.sport}</p>
          </div>

          <div className="space-y-4 p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Day</dt>
                <dd className="font-medium text-ink">{shortDate(date)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{picked.length > 1 ? `Times (${picked.length})` : "Time"}</dt>
                <dd className="text-right font-medium text-ink">
                  {picked.length === 0
                    ? "Not picked yet"
                    : picked.map((x) => (
                        <span key={x.id} className="block">
                          {format12h(x.startTime)} – {format12h(x.endTime)}
                        </span>
                      ))}
                </dd>
              </div>
              {picked.length > 1 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Per slot</dt>
                  <dd className="font-medium text-ink">Rs {court.pricePerSlotPKR.toLocaleString()}</dd>
                </div>
              )}
              {court.discountPercent > 0 && court.usualPricePKR && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Usual price</dt>
                  <dd className="text-muted line-through">Rs {court.usualPricePKR.toLocaleString()}</dd>
                </div>
              )}
            </dl>

            <div className="flex items-end justify-between gap-3 border-t border-dashed border-line pt-4">
              <p className="text-sm text-muted">
                {mode === "SPLIT" && invited.length > 0 ? "Your share" : "Total"}
                {court.discountPercent > 0 && (
                  <span className="ml-2 rounded-pill bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                    {court.discountPercent}% off
                  </span>
                )}
              </p>
              <p className="font-heading text-2xl font-black leading-none text-ink">
                Rs {(mode === "SPLIT" && invited.length > 0 ? share : total).toLocaleString()}
              </p>
            </div>

            {/* Player: pay full or split */}
            {picked.length > 0 && isPlayer && (
              <div>
                <p className="label">Who pays?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("SINGLE");
                      setInvited([]);
                    }}
                    disabled={submitting}
                    aria-pressed={mode === "SINGLE"}
                    className={`rounded-2xl border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      mode === "SINGLE" ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                    }`}
                  >
                    Just me
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("SPLIT")}
                    disabled={picked.length > 1 || submitting}
                    aria-pressed={mode === "SPLIT"}
                    className={`rounded-2xl border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      mode === "SPLIT" ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                    }`}
                  >
                    Split with friends
                  </button>
                </div>
                {picked.length > 1 && (
                  <p className="mt-2 text-xs text-muted">Split with friends works with one slot at a time.</p>
                )}

                {mode === "SPLIT" && (
                  <div className="mt-3 space-y-2">
                    {loadingFriends ? (
                      <div className="h-12 animate-pulse rounded-2xl bg-mist" />
                    ) : friends.length === 0 ? (
                      <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                        You have no friends added yet. Search players from your dashboard and send a request.
                      </p>
                    ) : (
                      <>
                        {friends.map((f) => {
                          const checked = invited.includes(f.userId);
                          return (
                            <label
                              key={f.userId}
                              className={`flex cursor-pointer items-center gap-3 rounded-2xl bg-mist/60 p-3 ${checked ? "ring-2 ring-ink" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={submitting}
                                onChange={() =>
                                  setInvited((ids) =>
                                    checked ? ids.filter((id) => id !== f.userId) : [...ids, f.userId],
                                  )
                                }
                                className="h-4 w-4 accent-ink"
                              />
                              <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                                {f.displayName || f.name}
                              </span>
                            </label>
                          );
                        })}
                        {invited.length > 0 && (
                          <p className="text-xs text-muted">
                            {invited.length + 1} players · about Rs {share.toLocaleString()} each
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Action */}
            {isPlayer ? (
              <button type="button" onClick={handleBook} disabled={buttonDisabled} className="btn-primary w-full">
                {buttonLabel}
              </button>
            ) : isLoggedIn ? (
              <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                Only player accounts can book courts.
              </p>
            ) : (
              <div>
                <button type="button" onClick={askLogin} className="btn-primary w-full">
                  Log in to book
                </button>
                <p className="mt-2 text-center text-xs text-muted">
                  You can check free slots without an account.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Phone: once a time is picked, keep the total and the button in reach */}
      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-sand/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="min-w-0 text-xs text-muted">
              <span className="block truncate font-semibold text-ink">
                {shortDate(date)} ·{" "}
                {picked.length === 1 ? format12h(picked[0].startTime) : `${picked.length} slots`}
              </span>
              Rs {total.toLocaleString()}
            </p>
            {isPlayer ? (
              <button type="button" onClick={handleBook} disabled={buttonDisabled} className="btn-primary shrink-0">
                {mode === "SPLIT" ? "Send invites" : "Continue"}
              </button>
            ) : !isLoggedIn ? (
              <button type="button" onClick={askLogin} className="btn-primary shrink-0">
                Log in to book
              </button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
};

export default BookingBox;
