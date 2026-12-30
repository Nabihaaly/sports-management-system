"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import FeaturedVenues from "./FeaturedVenues";
import {
  getAvailableTournamentPackages,
  TournamentPackageDetails,
} from "@/services/Tournaments";
import RacketBuddy from "./RacketBuddy";
import Reveal from "./Reveal";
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
const TOUR_PHOTOS = ["/images/tour-1.jpg", "/images/tour-2.jpg", "/images/tour-3.jpg", "/images/tour-4.jpg"];

// Numbers that count up to their new value instead of jumping.
const useCountUp = (target: number, ms = 380) => {
  const [shown, setShown] = useState(target);
  const fromRef = useRef(target);
  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
};

const Hero = () => {
  const { setshowsignup } = useSports();
  const openSignup = () => setshowsignup(true);

  // Upcoming tournaments (real data; guests without access just see the banner)
  const [tournaments, setTournaments] = useState<TournamentPackageDetails[]>([]);
  useEffect(() => {
    getAvailableTournamentPackages()
      .then((data: { tournamentPackages?: TournamentPackageDetails[] }) => {
        const list = (data.tournamentPackages ?? [])
          .filter((p) => p.status === "AVAILABLE")
          .sort((a, b) => a.tournamentDate.localeCompare(b.tournamentDate))
          .slice(0, 3);
        setTournaments(list);
      })
      .catch(() => setTournaments([]));
  }, []);

  // "Split the booking" demo slider — just arithmetic, no backend involved
  const [splitPlayers, setSplitPlayers] = useState(4);
  const DEMO_PRICE = 4000;
  const perHead = useCountUp(Math.ceil(DEMO_PRICE / splitPlayers));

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
      {/* Hero — rounded court photo card, same shape as the dashboard banner */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-5">
        {/* fills the first screen: viewport minus navbar + top gap; clamped so it never gets silly on tiny/huge screens */}
        <div className="relative h-[calc(100svh-6.5rem)] max-h-[860px] min-h-[540px] overflow-hidden rounded-3xl bg-forest text-white">
        <img
          src="/images/cta-court.jpg"
          alt="Racket and ball on a green court"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* navy tint + readability gradients */}
        <div className="absolute inset-0 bg-forest-deep/50" />
        <div className="absolute inset-0 bg-gradient-to-b from-coal/60 via-transparent to-coal/70" />

        <div className="relative flex h-full flex-col justify-between px-6 pb-8 pt-10 sm:px-10 sm:pt-12">
          <div className="flex items-start justify-between gap-6">
            {/* Headline */}
            <div>
              <h1 className="hero-in font-heading text-6xl font-extrabold leading-[0.95] tracking-tight sm:text-8xl" style={{ "--i": 0 } as React.CSSProperties}>
                Game on,
                <br />
                <span className="text-lime">anytime.</span>
              </h1>
              <p className="hero-in mt-4 max-w-xs text-sm text-white/85" style={{ "--i": 1 } as React.CSSProperties}>
                Anytime, anywhere — book your favourite court in Karachi in
                seconds, or split it with friends.
              </p>
            </div>

            {/* Right-side mini nav (reference style) */}
            <nav aria-label="Explore" className="hero-in hidden shrink-0 pt-10 text-right md:block" style={{ "--i": 2 } as React.CSSProperties}>
              <ul className="space-y-3 text-sm font-semibold">
                {[
                  { label: "Book a court", href: "/venues" },
                  { label: "Find a rival", href: "#rivals" },
                  { label: "3D courts", href: "#platforms" },
                  { label: "List your venue", href: "/listYourVenue" },
                ].map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="group inline-flex items-center gap-2 text-white/85 transition hover:text-lime"
                    >
                      {l.label}
                      <span className="text-lime transition group-hover:-translate-x-0.5" aria-hidden="true">
                        ◂
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6">
            {/* Quick book bar — glass strip with plain text + lime Book tag */}
            <div className="hero-in flex w-full max-w-2xl flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-white/15 bg-white/10 px-6 py-4 backdrop-blur-md" style={{ "--i": 3 } as React.CSSProperties}>
              {[
                { label: "Activity", value: "Rent a court" },
                { label: "Location", value: "Karachi, Pakistan" },
                { label: "Sports", value: `${SPORTS[0]}, ${SPORTS[1]} & more` },
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">
                    <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                    {item.label}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-white">{item.value}</p>
                </div>
              ))}
              <Link
                href="/venues"
                className="ml-auto inline-flex items-center bg-lime py-2.5 pl-7 pr-6 text-sm font-bold text-coal transition hover:bg-lime-dark [clip-path:polygon(16px_0,100%_0,100%_100%,0_100%,0_50%)]"
              >
                Book
              </Link>
            </div>

            {/* Khellu, bottom-right */}
            <div className="hero-in relative hidden shrink-0 lg:block" style={{ "--i": 4 } as React.CSSProperties}>
              <span className="absolute -left-24 top-2 rounded-2xl rounded-br-none bg-cream px-3 py-2 text-xs font-semibold text-ink">
                Scene on hai!
              </span>
              <RacketBuddy pose="racket" greet className="h-32 w-auto text-white" />
            </div>
          </div>
        </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pt-5">
        {/* How it works — three stat-style cards (photo / navy / lime) */}
        <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* 01 — photo card → venues */}
          <Reveal as="li" delay={0}>
            <Link
              href="/venues"
              className="step-card relative flex min-h-[260px] flex-col overflow-hidden rounded-3xl p-6 text-white"
            >
              <img src="/images/steps-ball.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-coal/85 via-coal/30 to-coal/20" />
              <div className="relative flex flex-1 flex-col">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">Step one</p>
                <p className="mt-auto font-heading text-6xl font-extrabold leading-none">
                  <span className="step-num">01<span className="text-lime">.</span></span>
                </p>
                <p className="mt-2 font-heading text-2xl font-extrabold leading-tight tracking-tight">Find a venue</p>
                <p className="mt-1 text-sm text-white/80">Browse approved courts by sport and area.</p>
              </div>
            </Link>
          </Reveal>

          {/* 02 — navy card → venues (slot dashes fill in when it scrolls into view) */}
          <Reveal as="li" delay={90}>
            <Link
              href="/venues"
              className="step-card flex min-h-[260px] flex-col rounded-3xl bg-forest p-6 text-white"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Step two</p>
              <p className="mt-auto font-heading text-6xl font-extrabold leading-none">
                <span className="step-num">02<span className="text-lime">.</span></span>
              </p>
              <p className="mt-2 font-heading text-2xl font-extrabold leading-tight tracking-tight">Lock your slot</p>
              <p className="mt-1 text-sm text-white/70">Pick a day and time. See what&apos;s free right now.</p>
              <div className="mt-4 flex gap-1.5" aria-hidden="true">
                {Array.from({ length: 9 }).map((_, i) => (
                  <span key={i} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                    {i < 7 && (
                      <span
                        className="dash-fill absolute inset-0 rounded-full bg-lime"
                        style={{ animationDelay: `${350 + i * 110}ms` }}
                      />
                    )}
                  </span>
                ))}
              </div>
            </Link>
          </Reveal>

          {/* 03 — lime card → sign up */}
          <Reveal as="li" delay={180}>
            <button
              type="button"
              onClick={openSignup}
              className="step-card flex min-h-[260px] w-full flex-col rounded-3xl bg-lime p-6 text-left text-coal"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-coal/60">Step three</p>
              <p className="mt-auto font-heading text-6xl font-extrabold leading-none">
                <span className="step-num">03.</span>
              </p>
              <p className="mt-2 font-heading text-2xl font-extrabold leading-tight tracking-tight">Show up and play</p>
              <p className="mt-1 text-sm text-coal/75">Book alone, or share the cost with friends.</p>
            </button>
          </Reveal>
        </ol>
      </section>

      {/* Venues */}
      <section id="bookings" className="scroll-mt-20 py-14 sm:py-16">
        <Reveal className="mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Venues</p>
              <h2 className="page-title mt-1">Aaj kahan <span className="rounded-2xl bg-lime px-2 text-coal">khelein?</span></h2>
            </div>
            <Link href="/venues" className="btn-outline shrink-0">See all venues</Link>
          </div>
          <FeaturedVenues limit={4} />
        </Reveal>
      </section>

      {/* Upcoming tournaments */}
      <section id="tournaments" className="scroll-mt-20 pb-14 sm:pb-16">
        <Reveal className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <p className="eyebrow text-lime">Upcoming tournaments</p>
            <h2 className="page-title mx-auto mt-2 max-w-2xl">
              The next big moment <span className="text-lime">starts here.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-muted">
              Venue-hosted tournaments you can book for your team — courts, timings and
              price locked in one package.
            </p>
          </div>

          {tournaments.length > 0 ? (
            <>
              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {tournaments.map((tp, i) => {
                  const d = new Date(tp.tournamentDate);
                  return (
                    <article
                      key={tp.id}
                      className="group relative flex min-h-[320px] flex-col justify-end overflow-hidden rounded-3xl bg-forest p-5 text-white"
                    >
                      <img
                        src={TOUR_PHOTOS[i % TOUR_PHOTOS.length]}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-coal/90 via-coal/35 to-coal/10" />
                      <span className="absolute left-4 top-4 rounded-2xl bg-cream px-3 py-2 text-center font-heading leading-none text-ink">
                        <span className="block text-xl font-extrabold">{d.getDate()}</span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider">
                          {d.toLocaleString("en", { month: "short" })}
                        </span>
                      </span>
                      <div className="relative">
                        <h3 className="font-heading text-2xl font-extrabold leading-tight tracking-tight">
                          {tp.title}
                        </h3>
                        <div className="transition duration-300 ease-out md:translate-y-3 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100">
                          <p className="mt-1 text-xs text-white/75">
                            {tp.venueName ? `${tp.venueName} · ` : ""}{tp.courtCount} court
                            {tp.courtCount === 1 ? "" : "s"} · Rs {tp.pricePKR.toLocaleString()}
                          </p>
                          <Link
                            href={`/player/tournaments/${tp.id}`}
                            className="btn-accent mt-4 inline-flex px-4 py-2 text-xs"
                          >
                            View details
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="mt-6 text-center">
                <Link href="/player/tournaments" className="btn-outline">View all tournaments</Link>
              </div>
            </>
          ) : (
            <div className="relative mt-8 overflow-hidden rounded-3xl bg-forest p-8 text-center text-white sm:p-12">
              <img src="/images/tour-1.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
              <div className="relative">
                <p className="font-heading text-3xl font-extrabold tracking-tight">
                  Tournaments run all year.
                </p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-white/75">
                  Log in as a player to see what&apos;s open right now, or host one at your venue.
                </p>
                <Link href="/player/tournaments" className="btn-accent mt-5 inline-flex">
                  See tournaments
                </Link>
              </div>
            </div>
          )}
        </Reveal>
      </section>

      {/* Find a rival */}
      <section id="rivals" className="scroll-mt-20 pb-14 sm:pb-16">
        <Reveal className="mx-auto max-w-6xl px-4">
          <div className="grid gap-10 overflow-hidden rounded-3xl bg-lime p-6 text-coal sm:p-10 md:grid-cols-[1.1fr_1fr] md:items-center">
            <div>
              <h2 className="font-heading text-4xl font-extrabold leading-[0.95] tracking-tight sm:text-5xl">
                Never play
                <br />
                <em>short</em> a player.
              </h2>
              <p className="mt-4 max-w-sm text-sm text-coal/75">
                Find people at your level, add them as friends and share the court
                — and the cost.
              </p>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-coal/55">
                Your level
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {["Beginner", "Intermediate", "Advanced"].map((l, i) => (
                  <span
                    key={l}
                    className={`rounded-pill px-4 py-1.5 text-xs font-semibold ${
                      i === 1 ? "bg-coal text-lime" : "border border-coal/30 text-coal"
                    }`}
                  >
                    {l}
                  </span>
                ))}
              </div>
              <button type="button" onClick={openSignup} className="btn-primary mt-6">
                Find your rival
              </button>
            </div>

            {/* You vs rival illustration */}
            <svg viewBox="0 0 320 180" className="mx-auto w-full max-w-sm" fill="none" aria-hidden="true">
              <text x="70" y="24" fill="#0a0f1f" fontSize="15" fontWeight="700" textAnchor="middle">You</text>
              <text x="250" y="24" fill="#0a0f1f" fontSize="15" fontWeight="700" textAnchor="middle">Rival</text>
              <line x1="160" y1="30" x2="160" y2="170" stroke="#0a0f1f" strokeWidth="3" strokeDasharray="4 10" />
              <circle cx="70" cy="80" r="26" fill="#0a0f1f" />
              <path d="M70 106 q-26 10 -26 54 h52 q0 -44 -26 -54z" fill="#0a0f1f" />
              <circle cx="250" cy="80" r="26" fill="#0a0f1f" />
              <path d="M250 106 q-26 10 -26 54 h52 q0 -44 -26 -54z" fill="#0a0f1f" />
              <circle cx="160" cy="52" r="8" fill="#0a0f1f" />
            </svg>
          </div>
        </Reveal>
      </section>

      {/* Split the booking — live little calculator */}
      <section className="pb-14 sm:pb-16">
        <Reveal className="mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-8 rounded-3xl bg-forest p-6 text-white sm:p-8 md:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 className="font-heading text-2xl font-extrabold tracking-tight text-white">
                Split the <span className="text-lime">booking.</span>
              </h2>
              <p className="mt-2 max-w-xs text-sm text-white/70">
                Everyone pays their own share before the court is confirmed.
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between gap-4 text-sm font-semibold text-white">
                <span>
                  {splitPlayers} players on a Rs {DEMO_PRICE.toLocaleString()} court
                </span>
                <span className="font-heading text-3xl font-extrabold text-lime">
                  Rs {perHead.toLocaleString()}
                  <span className="ml-1 font-body text-xs font-medium text-white/60">each</span>
                </span>
              </div>
              {/* Slider: big hit area — click or drag anywhere on the line */}
              <div className="relative mt-3 h-10 w-full select-none">
                <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-white/20" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-lime"
                    style={{ width: `${((splitPlayers - 2) / 4) * 100}%`, transition: "width 160ms ease-out" }}
                  />
                </div>
                {/* step dots */}
                {[2, 3, 4, 5, 6].map((n) => (
                  <span
                    key={n}
                    aria-hidden="true"
                    className={`absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      n <= splitPlayers ? "bg-coal/40" : "bg-white/40"
                    }`}
                    style={{ left: `${((n - 2) / 4) * 100}%` }}
                  />
                ))}
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime shadow-[0_0_0_4px_rgba(10,15,31,0.6)]"
                  style={{ left: `${((splitPlayers - 2) / 4) * 100}%`, transition: "left 160ms ease-out" }}
                />
                <input
                  type="range"
                  min={2}
                  max={6}
                  value={splitPlayers}
                  onChange={(e) => setSplitPlayers(Number(e.target.value))}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label="Number of players"
                />
              </div>
              <div className="mt-2 flex gap-1.5" aria-hidden="true">
                {Array.from({ length: splitPlayers }).map((_, i) => (
                  <span key={i} className="khellu-pop inline-block">
                    <RacketBuddy className="h-8 w-auto text-white" />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 3D court view */}
      <section id="platforms" className="scroll-mt-20 pb-14 sm:pb-16">
        <Reveal className="mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 className="page-title">
                Walk the court
                <br />
                <span className="rounded-2xl bg-lime px-2 text-coal">before</span> you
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
        </Reveal>
      </section>

      {/* Venue owners */}
      <section id="owners" className="scroll-mt-20 pb-14 sm:pb-16">
        <Reveal className="mx-auto max-w-6xl px-4">
          <div className="grid gap-8 rounded-3xl bg-mist p-6 sm:p-10 md:grid-cols-2 md:items-center">
            <div>
              <h2 className="page-title">
                Own a court?
                <br />
                <span className="rounded-2xl bg-lime px-2 text-coal">Fill it.</span>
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
        </Reveal>
      </section>

      {/* Big CTA */}
      <section>
        <div className="relative overflow-hidden bg-forest px-4 pb-16 pt-16 text-center text-white sm:pb-20 sm:pt-20">
          <img
            src="/images/hero-court.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-forest-deep/60" />
          <Reveal>
          <h2 className="relative font-heading text-[16vw] font-extrabold leading-[0.85] tracking-tight sm:text-9xl">
            scene on <span className="text-lime">karo</span>
          </h2>
          <p className="relative mx-auto mt-4 max-w-md text-sm text-white/75">
            Khellu is waiting on court — your next match is a click away.
          </p>
          <button type="button" onClick={openSignup} className="btn-accent relative mt-6">
            Book your slot
          </button>
          </Reveal>
        </div>
      </section>
    </main>
  );
};

export default Hero;
