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

type Pick_ = { court: PublicCourt; slot: Slot };

const MAX_SLOTS = 4; // most slots one player can pick in one go

// First date (from `start`, within 8 weeks) on which at least one court is open.
const firstOpenDate = (courts: PublicCourt[], start: string) => {
  const last = lastBookableISO();
  for (let i = 0; i < 56; i++) {
    const iso = addDays(start, i);
    if (iso > last) break;
    if (courts.some((c) => c.openDays.includes(weekdayOf(iso)))) return iso;
  }
  return start;
};

// Merge picked slots on the same court into ranges when the hours touch
// (display only — the backend still books one slot at a time).
const mergeRanges = (picks: Pick_[]) => {
  const byCourt = new Map<string, Pick_[]>();
  for (const p of picks) {
    const list = byCourt.get(p.court.id) ?? [];
    list.push(p);
    byCourt.set(p.court.id, list);
  }
  const ranges: { court: PublicCourt; start: string; end: string; count: number }[] = [];
  for (const list of byCourt.values()) {
    const sorted = [...list].sort((a, b) => a.slot.startTime.localeCompare(b.slot.startTime));
    let run: Pick_[] = [];
    const flush = () => {
      if (run.length === 0) return;
      ranges.push({
        court: run[0].court,
        start: run[0].slot.startTime,
        end: run[run.length - 1].slot.endTime,
        count: run.length,
      });
      run = [];
    };
    for (const p of sorted) {
      if (run.length > 0 && run[run.length - 1].slot.endTime !== p.slot.startTime) flush();
      run.push(p);
    }
    flush();
  }
  return ranges;
};

// Book on the venue page, Vibora-style: pick a day, see every court with its
// free hours and price, tap one hour or several (across courts too), and the
// total updates as you tap. Anyone can look; only a logged-in player can book.
const BookingBox = ({ courts, initialSport, initialDate, onCourtChange }: Props) => {
  const router = useRouter();
  const { isLoggedIn, session, setshowsignin } = useSports();
  const isPlayer = isLoggedIn && session?.user.role === "PLAYER";

  const sports = useMemo(() => Array.from(new Set(courts.map((c) => c.sport))), [courts]);
  // "ALL" shows every court; a sport chip narrows the list
  const [sport, setSport] = useState<string>(
    initialSport && sports.includes(initialSport) ? initialSport : "ALL",
  );
  const shownCourts = sport === "ALL" ? courts : courts.filter((c) => c.sport === sport);

  const today = todayISO();
  const [date, setDate] = useState(() => {
    const start =
      initialDate && initialDate >= today && initialDate <= lastBookableISO() ? initialDate : today;
    return firstOpenDate(courts, start);
  });

  // Slots for every court on the chosen day
  const [slotsByCourt, setSlotsByCourt] = useState<
    Record<string, { loading: boolean; error: string; slots: Slot[] }>
  >({});
  const [availableOnly, setAvailableOnly] = useState(true);
  const [picked, setPicked] = useState<Pick_[]>([]);

  const [mode, setMode] = useState<"SINGLE" | "SPLIT">("SINGLE");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [invited, setInvited] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const weekday = weekdayOf(date);

  // Tell the page which court to show details / 3D for:
  // the court of the last tapped slot, otherwise the first one in the list.
  useEffect(() => {
    const c = picked.length > 0 ? picked[picked.length - 1].court : shownCourts[0];
    if (c) onCourtChange?.(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked.length > 0 ? picked[picked.length - 1].court.id : shownCourts[0]?.id]);

  // Day changed → load slots for every court that is open that day
  useEffect(() => {
    setPicked([]);
    const open = courts.filter((c) => c.openDays.includes(weekdayOf(date)));
    setSlotsByCourt(
      Object.fromEntries(open.map((c) => [c.id, { loading: true, error: "", slots: [] }])),
    );
    let cancelled = false;
    open.forEach((c) => {
      getCourtSlots(c.id, date)
        .then((data) => {
          if (cancelled) return;
          setSlotsByCourt((m) => ({
            ...m,
            [c.id]: { loading: false, error: "", slots: data.slots ?? [] },
          }));
        })
        .catch((e: unknown) => {
          if (cancelled) return;
          setSlotsByCourt((m) => ({
            ...m,
            [c.id]: {
              loading: false,
              error: e instanceof Error ? e.message : "Could not load slots",
              slots: [],
            },
          }));
        });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, courts.map((c) => c.id).join(",")]);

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

  if (courts.length === 0) {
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
  const isPicked = (s: Slot) => picked.some((x) => x.slot.id === s.id);

  const total = picked.reduce((sum, p) => sum + p.court.pricePerSlotPKR, 0);
  const share = Math.ceil(total / (invited.length + 1));
  const ranges = mergeRanges(picked);

  const toggleSlot = (court: PublicCourt, slot: Slot) => {
    const already = isPicked(slot);
    if (!already && picked.length >= MAX_SLOTS) {
      toast.error(`You can pick up to ${MAX_SLOTS} slots at a time`);
      return;
    }
    const next = already ? picked.filter((x) => x.slot.id !== slot.id) : [...picked, { court, slot }];
    setPicked(next);
  };

  const askLogin = () => {
    toast("Log in first to book this court");
    setshowsignin(true);
  };

  const refreshCourt = async (courtId: string) => {
    try {
      const data = await getCourtSlots(courtId, date);
      setSlotsByCourt((m) => ({ ...m, [courtId]: { loading: false, error: "", slots: data.slots ?? [] } }));
    } catch {
      /* keep the old grid */
    }
  };

  const handleBook = async () => {
    if (!isLoggedIn) return askLogin();
    if (!isPlayer) return void toast.error("Only player accounts can book courts");
    if (picked.length === 0) return void toast.error("Tap a time slot first");
    if (mode === "SPLIT" && invited.length === 0) return void toast.error("Pick at least one friend to split with");

    setSubmitting(true);
    try {
      if (mode === "SPLIT") {
        // One split booking per slot (the backend splits one slot at a time).
        // Friends get one invitation per slot and pay their share of each.
        const failed: string[] = [];
        let sent = 0;
        for (const p of picked) {
          try {
            await createSplitBooking({
              courtId: p.court.id,
              date,
              startTime: p.slot.startTime,
              invitedUserIds: invited,
            });
            sent++;
          } catch {
            failed.push(`${p.court.courtName} ${format12h(p.slot.startTime)}`);
          }
        }
        if (failed.length > 0) {
          toast.error(`Could not hold: ${failed.join(", ")}`);
        }
        if (sent > 0) {
          toast.success(
            sent === 1
              ? "Invitations sent — the slot is held until your friends reply"
              : `Invitations sent for ${sent} slots — your friends accept and pay each slot's share`,
          );
        }
        const courtIds = Array.from(new Set(picked.map((p) => p.court.id)));
        setPicked([]);
        setInvited([]);
        setMode("SINGLE");
        await Promise.all(courtIds.map(refreshCourt)); // show the slots as taken
        return;
      }

      // One booking per slot, one after another (each is held for 10 minutes).
      const ids: string[] = [];
      const failed: string[] = [];
      for (const p of picked) {
        try {
          const booking = await createBooking({
            courtId: p.court.id,
            date,
            startTime: p.slot.startTime,
          });
          ids.push(booking.id);
        } catch {
          failed.push(`${p.court.courtName} ${format12h(p.slot.startTime)}`);
        }
      }

      if (failed.length > 0) {
        toast.error(
          `${failed.join(", ")} ${failed.length === 1 ? "was" : "were"} just taken${ids.length ? " — the rest are held for you" : ""}`,
        );
      }

      if (ids.length === 0) {
        setPicked([]);
        await Promise.all(Array.from(new Set(picked.map((p) => p.court.id))).map(refreshCourt));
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

  const buttonLabel = submitting
    ? "Processing..."
    : picked.length === 0
      ? "Tap the hours you want"
      : mode === "SPLIT"
        ? "Send split invitations"
        : "Continue to payment";
  const buttonDisabled = picked.length === 0 || submitting || (mode === "SPLIT" && invited.length === 0);

  return (
    <section id="book" className="scroll-mt-24" aria-label="Book a slot">
      <p className="eyebrow">Book a slot</p>
      <h2 className="section-title mt-1">Pick a court, tap the hours</h2>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Every court below shows its free hours for the day, with the price. Take one hour or
        several — even on different courts — and the total updates as you tap.
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        {/* ---------- Day + all courts ---------- */}
        <div className="card space-y-6">
          <div className="space-y-3">
            <DateStrip
              value={date}
              onChange={setDate}
              isDisabled={(iso) => !courts.some((c) => c.openDays.includes(weekdayOf(iso)))}
            />
            <div className="flex flex-wrap items-center gap-2">
              {sports.length > 1 && (
                <>
                  <button type="button" onClick={() => setSport("ALL")} aria-pressed={sport === "ALL"} className={chip(sport === "ALL")}>
                    All courts
                  </button>
                  {sports.map((s) => (
                    <button key={s} type="button" onClick={() => setSport(s)} aria-pressed={sport === s} className={chip(sport === s)}>
                      {s}
                    </button>
                  ))}
                </>
              )}
              <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs font-medium text-muted">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Available only
              </label>
            </div>
          </div>

          {/* One block per court */}
          <div className="space-y-6">
            {shownCourts.map((c) => {
              const openToday = c.openDays.includes(weekday);
              const state = slotsByCourt[c.id];
              const all = state?.slots ?? [];
              const freeCount = all.filter(isFree).length;
              const list = availableOnly ? all.filter((s) => isFree(s) || isPicked(s)) : all;

              return (
                <div key={c.id} className="border-t border-line pt-5 first:border-t-0 first:pt-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <div className="min-w-0">
                      <p className="font-heading text-lg font-black uppercase leading-tight text-ink">
                        {c.courtName}
                      </p>
                      <p className="text-xs text-muted">
                        {c.sport} · {c.courtType === "INDOOR" ? "Indoor" : "Outdoor"} · up to {c.maxPlayers} players ·{" "}
                        {c.bookingDurationMinutes} min slots
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-ink">
                      Rs {c.pricePerSlotPKR.toLocaleString()}
                      <span className="font-normal text-muted"> / slot</span>
                      {c.discountPercent > 0 && (
                        <span className="ml-2 rounded-pill bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                          {c.discountPercent}% off
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="mt-3">
                    {!openToday ? (
                      <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                        Closed on {weekday.charAt(0) + weekday.slice(1).toLowerCase()}s.
                      </p>
                    ) : !state || state.loading ? (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <div key={i} className="h-11 animate-pulse rounded-2xl bg-mist" />
                        ))}
                      </div>
                    ) : state.error ? (
                      <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.error}</p>
                    ) : freeCount === 0 ? (
                      <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                        Fully booked on {shortDate(date)}.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {list.map((s) => {
                          const free = isFree(s);
                          const active = isPicked(s);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              disabled={!free || submitting}
                              onClick={() => toggleSlot(c, s)}
                              aria-pressed={active}
                              className={`slot-tile rounded-2xl border px-2 py-2 text-center transition ${
                                active
                                  ? "is-picked border-ink bg-lime text-coal"
                                  : free
                                    ? "border-line bg-sand text-ink hover:border-ink"
                                    : "border-transparent bg-mist text-muted"
                              }`}
                            >
                              <span className={`block text-sm font-semibold ${!free && !active ? "line-through" : ""}`}>
                                {format12h(s.startTime)}
                              </span>
                              <span className={`block text-[11px] ${active ? "text-coal/70" : "text-muted"}`}>
                                {free || active ? `Rs ${c.pricePerSlotPKR.toLocaleString()}` : "Taken"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ---------- Your booking (summary) ---------- */}
        <aside className="overflow-hidden rounded-3xl border border-line bg-sand lg:sticky lg:top-24">
          <div className="bg-forest px-5 py-4 text-white">
            <p className="eyebrow text-lime">Your booking</p>
            <p className="mt-1 font-heading text-xl font-black uppercase leading-tight">{shortDate(date)}</p>
            <p className="text-xs text-white/70">
              {picked.length === 0
                ? "No hours picked yet"
                : `${picked.length} slot${picked.length === 1 ? "" : "s"}`}
            </p>
          </div>

          <div className="space-y-4 p-5">
            {ranges.length === 0 ? (
              <p className="rounded-2xl bg-mist/60 px-4 py-3 text-sm text-muted">
                Tap the hours you want — they will show up here.
              </p>
            ) : (
              <ul className="space-y-2">
                {ranges.map((r) => (
                  <li
                    key={`${r.court.id}-${r.start}`}
                    className="flex items-start justify-between gap-3 rounded-2xl bg-sand px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{r.court.courtName}</p>
                      <p className="text-xs text-muted">
                        {format12h(r.start)} – {format12h(r.end)}
                        {r.count > 1 ? ` · ${r.count} slots` : ""}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-ink">
                      Rs {(r.court.pricePerSlotPKR * r.count).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-end justify-between gap-3 border-t border-dashed border-line pt-4">
              <p className="text-sm text-muted">
                {mode === "SPLIT" && invited.length > 0 ? "Your share" : "Total"}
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
                      mode === "SINGLE" ? "border-ink bg-ink text-cream" : "border-line bg-sand text-ink hover:border-ink"
                    }`}
                  >
                    Just me
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("SPLIT")}
                    disabled={submitting}
                    aria-pressed={mode === "SPLIT"}
                    className={`rounded-2xl border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      mode === "SPLIT" ? "border-ink bg-ink text-cream" : "border-line bg-sand text-ink hover:border-ink"
                    }`}
                  >
                    Split with friends
                  </button>
                </div>
                {mode === "SPLIT" && picked.length > 1 && (
                  <p className="mt-2 text-xs text-muted">
                    Your friends will get one invitation per slot ({picked.length} in all) and pay
                    their share of each.
                  </p>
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

      {/* Phone: once an hour is picked, keep the total and the button in reach */}
      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-sand/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="min-w-0 text-xs text-muted">
              <span className="block truncate font-semibold text-ink">
                {shortDate(date)} · {picked.length} slot{picked.length === 1 ? "" : "s"}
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
