"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DateStrip from "@/Components/DateStrip";
import RacketBuddy from "@/Components/RacketBuddy";
import RatingBadge from "@/Components/RatingBadge";
import FavoriteButton from "@/Components/FavoriteButton";
import { listVenues, VenueSummary } from "@/services/publicVenues";
import { capitalize, isISODate, lastBookableISO, shortDate, todayISO, weekdayOf } from "@/lib/dates";

// Public venues page — anyone can browse; booking asks for login on the venue page.
const Explorer = () => {
  const params = useSearchParams();

  const [venues, setVenues] = useState<VenueSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Karachi"); // launch city
  const [sport, setSport] = useState(params.get("sport") ?? "");
  const paramDate = params.get("date");
  const [date, setDate] = useState(
    isISODate(paramDate) && paramDate >= todayISO() && paramDate <= lastBookableISO() ? paramDate : todayISO(),
  );

  // "Book now ▾ Padel" in the navbar changes ?sport= while we are already on this page
  const sportParam = params.get("sport") ?? "";
  useEffect(() => setSport(sportParam), [sportParam]);

  useEffect(() => {
    listVenues()
      .then((data) => setVenues(Array.isArray(data) ? data : []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  // Filter options come from the data (only what really exists)
  const sports = useMemo(
    () => Array.from(new Set(venues.flatMap((v) => v.sports))).sort(),
    [venues],
  );
  // Launch city only (expand this list when new cities go live)
  const cities = ["Karachi"];

  const day = weekdayOf(date);
  const q = query.trim().toLowerCase();

  const results = venues.filter((v) => {
    if (city && v.city?.toLowerCase() !== city.toLowerCase()) return false;
    if (q && !`${v.venueName} ${v.address} ${v.city}`.toLowerCase().includes(q)) return false;
    // open on the chosen day (for the chosen sport, if one is picked)
    const services = sport ? v.services.filter((s) => s.sport === sport) : v.services;
    return services.some((s) => s.openDays.includes(day));
  });

  const isToday = date === todayISO();
  const chip = (active: boolean) => (active ? "chip-active" : "chip hover:border-ink");

  return (
    <div className="page">
      <div className="flex items-end justify-between gap-6 border-b border-line pb-6">
        <div className="max-w-2xl space-y-2">
          <h1 className="page-title">Book your court</h1>
          <p className="text-sm text-muted">
            Pick a sport and a day. Open any venue to see its courts, photos, 3D view and free slots.
          </p>
        </div>
        <RacketBuddy pose="racket" greet className="hidden h-24 w-auto shrink-0 text-ink sm:block" />
      </div>

      {/* Filters */}
      <div className="card mt-8 space-y-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
          <div>
            <label htmlFor="venue-search" className="label">Search</label>
            <input
              id="venue-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Venue name or area"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="venue-city" className="label">City</label>
            <select id="venue-city" value={city} onChange={(e) => setCity(e.target.value)} className="input">
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {sports.length > 0 && (
          <div>
            <p className="label">Sport</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by sport">
              <button type="button" onClick={() => setSport("")} aria-pressed={!sport} className={chip(!sport)}>
                All sports
              </button>
              {sports.map((s) => (
                <button key={s} type="button" onClick={() => setSport(s)} aria-pressed={sport === s} className={chip(sport === s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="label">Day</p>
          <DateStrip value={date} onChange={setDate} weeksAhead={4} />
        </div>
      </div>

      {/* Count line */}
      {!loading && !error && (
        <p className="mt-8 text-sm text-muted" aria-live="polite">
          <span className="font-heading text-lg font-black text-ink">
            {results.length} venue{results.length === 1 ? "" : "s"}
          </span>
          {sport ? ` · ${sport}` : ""} · {isToday ? "Today, " : ""}{shortDate(date)}
        </p>
      )}

      {/* Results */}
      {loading ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-96 animate-pulse rounded-3xl bg-mist" />
          ))}
        </div>
      ) : error ? (
        <p className="mt-8 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          Could not load venues right now. Please try again in a moment.
        </p>
      ) : results.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-line p-10 text-center">
          <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
            {venues.length === 0 ? "Venues are being onboarded" : "Khellu couldn\u2019t find anything"}
          </p>
          <p className="mt-2 text-sm text-muted">
            {venues.length === 0
              ? "Check back soon."
              : `Nothing is open on ${capitalize(day)} with these filters \u2014 try another day or sport.`}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {results.map((v) => {
            const venueHref = `/venue/${v.id}?date=${date}`;
            // chosen sport first, then the rest
            const services = [...v.services].sort(
              (a, b) => Number(b.sport === sport) - Number(a.sport === sport),
            );
            return (
              <article key={v.id} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-sand">
                <div className="relative">
                <Link href={venueHref} className="group relative block aspect-[16/10] overflow-hidden bg-forest">
                  {v.images?.[0] && (
                    <img
                      src={v.images[0]}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-coal/70 via-transparent to-transparent" />
                  {v.maxDiscountPercent > 0 && (
                    <span className="absolute left-4 top-4 rounded-pill bg-lime px-3 py-1 text-xs font-bold text-coal">
                      Up to {v.maxDiscountPercent}% off
                    </span>
                  )}
                  <RatingBadge rating={v.rating} className="absolute right-16 top-4" />
                  <p className="eyebrow absolute bottom-4 left-5 text-white/85">{v.city}</p>
                </Link>
                <FavoriteButton venueId={v.id} className="absolute right-4 top-4" />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <Link href={venueHref} className="hover:underline">
                    <h2 className="font-heading text-2xl font-black uppercase leading-[0.95] tracking-tight text-ink">
                      {v.venueName}
                    </h2>
                  </Link>
                  <p className="mt-1.5 text-sm text-muted">
                    {v.address} · {v.sports.length} sport{v.sports.length === 1 ? "" : "s"}
                  </p>

                  {/* One row per sport — opens the venue with that sport and day selected */}
                  <ul className="mt-4 divide-y divide-line border-t border-line">
                    {services.map((s) => {
                      const open = s.openDays.includes(day);
                      return (
                        <li key={s.sport}>
                          <Link
                            href={`${venueHref}&sport=${encodeURIComponent(s.sport)}`}
                            className={`group flex items-center justify-between gap-3 py-3 ${open ? "" : "opacity-50"}`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-ink group-hover:underline">{s.sport}</span>
                              <span className="block text-xs text-muted">
                                {s.courtCount} court{s.courtCount === 1 ? "" : "s"}
                                {!open && ` · closed ${capitalize(day)}`}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-heading text-lg font-black leading-tight text-ink">
                                Rs {s.fromPricePKR.toLocaleString()}
                                <span className="font-body text-xs font-medium text-muted"> /slot</span>
                              </span>
                              {s.usualPricePKR && (
                                <span className="block text-xs text-muted line-through">
                                  Rs {s.usualPricePKR.toLocaleString()}
                                </span>
                              )}
                            </span>
                            <span className="text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true">›</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default function VenuesPage() {
  return (
    <Suspense fallback={<div className="page"><div className="h-96 animate-pulse rounded-3xl bg-mist" /></div>}>
      <Explorer />
    </Suspense>
  );
}
