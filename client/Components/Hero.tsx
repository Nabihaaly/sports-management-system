"use client";

import { useState } from "react";
import Link from "next/link";
import FeaturedVenues from "./FeaturedVenues";
import RacketBuddy from "./RacketBuddy";
import { useSports } from "@/Context/SportsContext";

const SPORTS = ["Padel", "Futsal", "Cricket", "Badminton", "Basketball", "Tennis"];

const STEPS = [
  { n: "1", title: "Find a venue", text: "Browse approved courts by sport and area." },
  { n: "2", title: "Lock your slot", text: "Pick a day and time. See what's free right now." },
  { n: "3", title: "Show up and play", text: "Book alone, or share the cost with friends." },
];

const OWNER_POINTS = [
  "Apply once, we verify your venue",
  "Add courts, photos, prices and weekly slots",
  "Upload a 3D scan of your court",
  "See every booking in one place",
];

// Public landing (guests). Logged-in users are redirected by <HomeRedirect />.
const Hero = () => {
  const { setshowsignup } = useSports();
  const openSignup = () => setshowsignup(true);

  // "Split the booking" demo slider — just arithmetic, no backend involved
  const [splitPlayers, setSplitPlayers] = useState(4);
  const DEMO_PRICE = 4000;

  // "Walk the court" demo: tap the court, the mascot walks there.
  // Feet position in the SVG's own coordinates (viewBox 340x220).
  const [spot, setSpot] = useState({ x: 170, y: 88 });
  const walkTo = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 340;
    const rawY = ((e.clientY - rect.top) / rect.height) * 220;
    // keep the feet inside the trapezoid (top edge y=90, bottom y=200)
    const y = Math.min(192, Math.max(102, rawY));
    const inset = 24; // half the mascot's width
    const left = 130 - (70 * (y - 90)) / 110 + inset;
    const right = 210 + (70 * (y - 90)) / 110 - inset;
    setSpot({ x: Math.min(right, Math.max(left, x)), y });
  };

  return (
    <main className="flex-1">
      {/* Intro strip */}
      <section className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 pt-6">
        <div className="max-w-sm">
          <p className="text-sm leading-relaxed text-muted">
            Book any court in Karachi, find a rival at your level, and split the
            bill with friends.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/venues" className="btn-outline px-4 py-2 text-xs">Find a court</Link>
            <a href="#rivals" className="btn-outline px-4 py-2 text-xs">Find a rival</a>
          </div>
        </div>
        <p
          lang="ur"
          dir="rtl"
          className="hidden font-heading text-2xl font-bold text-ink sm:block"
        >
          اب کھیل جمے گا
        </p>
      </section>

      {/* Hero board */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-5">
        <div className="relative overflow-hidden rounded-3xl bg-forest text-white">
          {/* court lines */}
          <svg
            className="absolute inset-0 h-full w-full opacity-20"
            viewBox="0 0 1000 480"
            preserveAspectRatio="none"
            fill="none"
            stroke="#C3EF29"
            strokeWidth="2"
            aria-hidden="true"
          >
            <rect x="60" y="90" width="880" height="360" rx="8" />
            <line x1="500" y1="90" x2="500" y2="450" />
            <circle cx="500" cy="270" r="70" />
            <rect x="60" y="180" width="130" height="180" />
            <rect x="810" y="180" width="130" height="180" />
          </svg>

          <div className="relative px-6 pb-6 pt-10 sm:px-10 sm:pt-14">
            <div className="flex items-end justify-between gap-6">
              <h1 className="font-heading text-[17vw] font-extrabold leading-[0.9] tracking-tight sm:text-8xl lg:text-9xl">
                ab khel
                <br />
                <span className="text-lime">jamega</span>
              </h1>
              <div className="relative hidden shrink-0 sm:block">
                <span className="absolute -left-28 -top-10 rounded-2xl rounded-br-none bg-cream px-3 py-2 text-xs font-semibold text-ink">
                  Padel? Scene on hai!
                </span>
                <RacketBuddy pose="racket" className="h-44 w-auto text-white" />
              </div>
            </div>

            {/* sport chips */}
            <div className="mt-8 flex flex-wrap gap-2">
              {SPORTS.map((s) => (
                <Link
                  key={s}
                  href={`/venues?sport=${encodeURIComponent(s)}`}
                  className="inline-flex items-center gap-2 rounded-pill border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:border-lime hover:text-lime"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                  {s}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* How it works — three cards, middle one dark */}
        <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li
              key={s.n}
              className={`rounded-3xl p-6 ${
                i === 1 ? "bg-forest text-white" : "border border-line bg-sand text-ink"
              }`}
            >
              {/* tiny illustration */}
              {i === 0 && (
                <svg viewBox="0 0 120 56" className="h-14 w-auto" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <rect x="4" y="8" width="48" height="40" rx="6" />
                  <line x1="28" y1="8" x2="28" y2="48" />
                  <rect x="68" y="8" width="48" height="40" rx="6" />
                  <circle cx="92" cy="28" r="9" />
                </svg>
              )}
              {i === 1 && (
                <p className="inline-flex rounded-2xl bg-cream px-4 py-1.5 font-heading text-3xl font-extrabold text-ink">
                  8:00
                </p>
              )}
              {i === 2 && (
                <svg viewBox="0 0 120 56" className="h-14 w-auto" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <line x1="60" y1="10" x2="60" y2="52" />
                  <path d="M10 52 h100" />
                  <circle cx="30" cy="22" r="8" fill="#C3EF29" stroke="none" />
                  <path d="M38 26 q18 14 36 18" strokeDasharray="2 6" />
                </svg>
              )}
              <p className="mt-4 font-heading text-2xl font-extrabold leading-tight tracking-tight">
                {s.title}
              </p>
              <p className={`mt-1.5 text-sm ${i === 1 ? "text-white/70" : "text-muted"}`}>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Venues */}
      <section id="bookings" className="scroll-mt-20 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="page-title">Aaj kahan khelein?</h2>
          <FeaturedVenues limit={3} />
          <div className="mt-6">
            <Link href="/venues" className="btn-outline">See all venues</Link>
          </div>
        </div>
      </section>

      {/* Find a rival */}
      <section id="rivals" className="scroll-mt-20 pb-14 sm:pb-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-10 overflow-hidden rounded-3xl bg-forest p-6 text-white sm:p-10 md:grid-cols-[1.1fr_1fr] md:items-center">
            <div>
              <h2 className="font-heading text-4xl font-extrabold leading-[0.95] tracking-tight sm:text-5xl">
                Never play
                <br />
                short a player.
              </h2>
              <p className="mt-4 max-w-sm text-sm text-white/75">
                Find people at your level, add them as friends and share the court
                — and the cost.
              </p>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">
                Your level
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {["Beginner", "Intermediate", "Advanced"].map((l, i) => (
                  <span
                    key={l}
                    className={`rounded-pill px-4 py-1.5 text-xs font-semibold ${
                      i === 1 ? "bg-lime text-coal" : "border border-white/25 text-white"
                    }`}
                  >
                    {l}
                  </span>
                ))}
              </div>
              <button type="button" onClick={openSignup} className="btn-accent mt-6">
                Find your rival
              </button>
            </div>

            {/* You vs rival illustration */}
            <svg viewBox="0 0 320 180" className="mx-auto w-full max-w-sm" fill="none" aria-hidden="true">
              <text x="70" y="24" fill="#fff" fontSize="15" fontWeight="700" textAnchor="middle">You</text>
              <text x="250" y="24" fill="#fff" fontSize="15" fontWeight="700" textAnchor="middle">Rival</text>
              <line x1="160" y1="30" x2="160" y2="170" stroke="#C3EF29" strokeWidth="3" strokeDasharray="4 10" />
              <circle cx="70" cy="80" r="26" fill="#F8F9F4" />
              <path d="M70 106 q-26 10 -26 54 h52 q0 -44 -26 -54z" fill="#F8F9F4" />
              <circle cx="250" cy="80" r="26" fill="#F8F9F4" />
              <path d="M250 106 q-26 10 -26 54 h52 q0 -44 -26 -54z" fill="#F8F9F4" />
              <circle cx="160" cy="52" r="8" fill="#C3EF29" />
            </svg>
          </div>
        </div>
      </section>

      {/* Split the booking — live little calculator */}
      <section className="pb-14 sm:pb-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-8 rounded-3xl border border-line bg-sand p-6 sm:p-8 md:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 className="section-title">Split the booking</h2>
              <p className="mt-2 max-w-xs text-sm text-muted">
                Everyone pays their own share before the court is confirmed.
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between gap-4 text-sm font-semibold text-ink">
                <span>
                  {splitPlayers} players on a Rs {DEMO_PRICE.toLocaleString()} court
                </span>
                <span className="font-heading text-3xl font-extrabold">
                  Rs {Math.ceil(DEMO_PRICE / splitPlayers).toLocaleString()}
                  <span className="ml-1 font-body text-xs font-medium text-muted">each</span>
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={6}
                value={splitPlayers}
                onChange={(e) => setSplitPlayers(Number(e.target.value))}
                className="mt-4 w-full accent-ink"
                aria-label="Number of players"
              />
              <div className="mt-2 flex gap-1.5" aria-hidden="true">
                {Array.from({ length: splitPlayers }).map((_, i) => (
                  <RacketBuddy key={i} className="h-8 w-auto text-ink" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3D court view */}
      <section id="platforms" className="scroll-mt-20 pb-14 sm:pb-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 className="page-title">
                Walk the court
                <br />
                before you
                <br />
                drive there.
              </h2>
              <p className="mt-4 max-w-md text-sm text-muted">
                Scanned courts open in 3D, so you can check the surface, the lights
                and the view from the bench.
              </p>
              <ul className="mt-5 flex flex-wrap gap-2">
                <li className="chip">Orbit &amp; zoom</li>
                <li className="chip">Real dimensions</li>
                <li className="chip">Owner-uploaded scans</li>
              </ul>
            </div>
            {/* court-in-perspective: tap anywhere on it, the mascot walks there */}
            <div className="mx-auto w-full max-w-sm">
              <svg
                viewBox="0 0 340 220"
                className="w-full cursor-pointer text-ink"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                onClick={walkTo}
                aria-hidden="true"
              >
                <path d="M60 200 L130 90 h80 L280 200 Z" />
                <line x1="95" y1="145" x2="245" y2="145" />
                <line x1="170" y1="90" x2="170" y2="200" strokeDasharray="3 8" />
                {/* invisible hit area so clicks inside the court always land */}
                <path d="M60 200 L130 90 h80 L280 200 Z" fill="transparent" stroke="none" />
                <g
                  style={{
                    transform: `translate(${spot.x - 25.5}px, ${spot.y - 70}px)`,
                    transition: "transform 650ms cubic-bezier(0.34, 1.3, 0.5, 1)",
                  }}
                >
                  <ellipse cx="25.5" cy="70" rx="21" ry="5" fill="currentColor" opacity="0.15" stroke="none" />
                  <RacketBuddy simple width={51} height={70} />
                </g>
              </svg>
              <p className="mt-2 text-center text-xs text-muted">Tap the court — khellu walks there.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Venue owners */}
      <section id="owners" className="scroll-mt-20 pb-14 sm:pb-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-8 rounded-3xl bg-mist p-6 sm:p-10 md:grid-cols-2 md:items-center">
            <div>
              <h2 className="page-title">
                Own a court?
                <br />
                Fill it.
              </h2>
              <p className="mt-3 max-w-sm text-sm text-muted">
                Players find, preview and book your courts without a single phone
                call.
              </p>
              <Link href="/listYourVenue" className="btn-primary mt-6 inline-flex">
                List your venue
              </Link>
            </div>
            <ul className="space-y-2.5">
              {OWNER_POINTS.map((p) => (
                <li key={p} className="flex items-start gap-3 border-b border-line pb-2.5 text-sm font-medium text-ink last:border-b-0">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-lime ring-1 ring-ink/30" aria-hidden="true" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Big CTA */}
      <section>
        <div className="relative overflow-hidden bg-forest px-4 pb-0 pt-16 text-center text-white sm:pt-20">
          <h2 className="font-heading text-[16vw] font-extrabold leading-[0.85] tracking-tight sm:text-9xl">
            scene on <span className="text-lime">karo</span>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm text-white/75">
            Khellu is waiting on court — your next match is a click away.
          </p>
          <button type="button" onClick={openSignup} className="btn-accent mt-6">
            Book your slot
          </button>
          <div className="mt-8 flex justify-center">
            <RacketBuddy pose="cheer" className="h-28 w-auto translate-y-2 text-white" />
          </div>
        </div>
      </section>
    </main>
  );
};

export default Hero;
