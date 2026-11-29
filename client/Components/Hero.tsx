"use client";

import Link from "next/link";
import FeaturedVenues from "./FeaturedVenues";
import { useSports } from "@/Context/SportsContext";

// Photos: Unsplash (free license, hotlinked with sizing params)
const HERO_PHOTO =
  "https://images.unsplash.com/photo-1499510318569-1a3d67dc3976?auto=format&fit=crop&w=1600&q=80";
const COURT_3D_PHOTO =
  "https://images.unsplash.com/photo-1620742820748-87c09249a72a?auto=format&fit=crop&w=1200&q=80";

const STEPS = [
  { n: "1", title: "Find a venue", text: "Browse approved courts by sport and city." },
  { n: "2", title: "Lock your slot", text: "Pick a date and time — see what's free in real time." },
  { n: "3", title: "Show up & play", text: "Book solo or split the bill with friends." },
];

const RIVAL_FEATURES = [
  {
    title: "Skill-matched players",
    text: "Search players by name, check their level and sports, and send a friend request.",
  },
  {
    title: "Request to play",
    text: "Post your sport, free time and budget as a match request when you need someone to play with.",
  },
  {
    title: "Split the booking",
    text: "Invite friends to a slot; everyone pays their own share before the court is confirmed.",
  },
];

const OWNER_POINTS = [
  "Apply once — we verify your venue",
  "Add courts, photos, prices and weekly slots",
  "Upload a 3D scan so players can walk the court",
  "See every booking across your venues",
];

// Public landing (guests). Logged-in users are redirected by <HomeRedirect /> before they see this.
const Hero = () => {
  const { setshowsignup } = useSports();
  const openSignup = () => setshowsignup(true);

  const outlineOnDark =
    "btn-outline border-white/30 text-white hover:border-white hover:bg-white hover:text-ink";

  return (
    <main className="flex-1">
      {/* Fig 9 — hero */}
      <section className="page pt-4 pb-0 sm:pt-6">
        <div className="relative overflow-hidden rounded-3xl bg-forest text-white">
          <img
            src={HERO_PHOTO}
            alt="Aerial view of a tennis court"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-deep via-forest/60 to-forest/20" />

          <div className="relative flex min-h-[520px] flex-col justify-between px-6 py-8 sm:min-h-[600px] sm:px-10 sm:py-10">
            <div className="flex flex-wrap gap-2">
              {["Padel", "Futsal", "Tennis", "Cricket"].map((s) => (
                <span key={s} className="chip border-white/20 bg-white/10 text-white backdrop-blur">
                  {s}
                </span>
              ))}
            </div>

            <div className="mt-16 max-w-3xl sm:mt-24">
              <p className="eyebrow text-lime">Karachi&apos;s court network</p>
              <h1 className="display mt-4 text-white">
                Ab Khel <span className="text-lime">Jamega</span>
              </h1>
              <p className="mt-6 max-w-xl text-base text-white/80 sm:text-lg">
                Book any court. Find a rival at your level. Walk the court in 3D before
                you show up.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/venues" className="btn-accent">
                  Find A Venue
                </Link>
                <button type="button" onClick={openSignup} className={outlineOnDark}>
                  Book Your Slot Now
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* How it works */}
        <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.n} className={i === 1 ? "card-lime" : "card-dark"}>
              <p className={`eyebrow ${i === 1 ? "text-ink/60" : "text-white/60"}`}>Step {s.n}</p>
              <p className="mt-3 font-heading text-2xl font-black uppercase leading-[0.95] tracking-tight">
                {s.title}
              </p>
              <p className={`mt-2 text-sm ${i === 1 ? "text-ink/70" : "text-white/70"}`}>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Fig 10 — real time booking */}
      <section id="bookings" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <p className="eyebrow">01 — Real Time Booking</p>
          <h2 className="page-title mt-2">Find the perfect court for your game</h2>
          <p className="mt-3 max-w-xl text-muted">
            From padel and futsal to pickleball and multi-purpose courts.
          </p>

          <FeaturedVenues limit={4} />

          <div className="mt-6">
            <Link href="/venues" className="btn-outline">
              See all venues &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* 02 — rival matching (SRS hero promise: "find a rival at your level") */}
      <section id="rivals" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:items-center">
            <div>
              <p className="eyebrow">02 — Find Your Rival</p>
              <h2 className="page-title mt-2">Never play short a player.</h2>
              <p className="mt-4 max-w-md text-muted">
                No partner? No problem. Find people at your level, add them as friends and
                share the court — and the cost.
              </p>
              <button type="button" onClick={openSignup} className="btn-primary mt-6">
                Join as a player
              </button>
            </div>

            <ul className="grid gap-3">
              {RIVAL_FEATURES.map((f, i) => (
                <li key={f.title} className="card flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime font-heading text-lg font-black text-ink">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-extrabold uppercase tracking-tight text-ink">
                      {f.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted">{f.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Fig 11 — 3D court view */}
      <section id="platforms" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-10 rounded-3xl bg-mist/60 p-6 sm:p-10 md:grid-cols-2">
            <div>
              <p className="eyebrow">03 — 3D Court View</p>
              <h2 className="page-title mt-2">Walk the court before you drive there.</h2>
              <p className="mt-4 text-muted">
                Courts in the network can be scanned in 3D. Check the surface, the lighting,
                the shade, the sightline from the bench. Pick the court that fits the
                session — not just the first free slot.
              </p>
              <ul className="mt-6 flex flex-wrap gap-2">
                <li className="chip">Orbit &amp; zoom</li>
                <li className="chip">Real dimensions</li>
                <li className="chip">Owner-uploaded scans</li>
              </ul>
            </div>
            <div className="group relative aspect-[4/3] overflow-hidden rounded-3xl bg-forest">
              <img
                src={COURT_3D_PHOTO}
                alt="Aerial view of a clay court"
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
              <span className="absolute left-4 top-4 inline-flex items-center rounded-pill bg-lime px-3 py-1 text-xs font-semibold text-ink">
                3D scan
              </span>
              <img
                src="/images/court-3d.svg"
                alt=""
                className="absolute bottom-4 right-4 w-40 rounded-2xl bg-white/90 p-2"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Venue owners */}
      <section id="owners" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="card-lime grid gap-8 p-6 sm:p-10 md:grid-cols-2 md:items-center">
            <div>
              <p className="eyebrow text-ink/60">For venue owners</p>
              <h2 className="page-title mt-2">Own a court? Fill it.</h2>
              <p className="mt-4 max-w-md text-ink/75">
                List your venue on Court Connect and let players find, preview and book
                your courts without a single phone call.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={openSignup} className="btn-primary">
                  List your venue
                </button>
                <Link href="/listYourVenue" className="btn-outline">
                  See what you get
                </Link>
              </div>
            </div>
            <ul className="space-y-3">
              {OWNER_POINTS.map((p) => (
                <li key={p} className="flex items-start gap-3 rounded-2xl bg-white/60 px-4 py-3 text-sm font-medium text-ink">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-forest" aria-hidden="true" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Fig 12 — CTA */}
      <section className="pb-16 sm:pb-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="card-dark px-6 py-14 text-center sm:px-10 sm:py-20">
            <p className="eyebrow text-lime">Ready when you are</p>
            <h2 className="display mt-4 text-white">
              Scene On <span className="text-lime">Karo</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-white/75">
              Your next big match is a click away. Discover premium venues near you and
              secure your slot instantly.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={openSignup} className="btn-accent">
                Book Your Slot Now
              </button>
              <Link href="/venues" className={outlineOnDark}>
                Find A Venue
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted">
          <span className="inline-flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-ink">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-lime" aria-hidden="true" />
            Court Connect
          </span>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/venues" className="hover:text-ink">Find a venue</Link>
            <Link href="#rivals" className="hover:text-ink">Find a rival</Link>
            <Link href="/listYourVenue" className="hover:text-ink">List your venue</Link>
          </nav>
          <span>All Copyrights Reserved</span>
        </div>
      </footer>
    </main>
  );
};

export default Hero;
