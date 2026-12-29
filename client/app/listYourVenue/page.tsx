"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSports } from "@/Context/SportsContext";
import { listVenues } from "@/services/publicVenues";

// Public page for venue owners: what they get, how to join, what they need.
// Every benefit listed here is something the product really does today.

const BENEFITS = [
  {
    title: "Your own venue page",
    text: "Photos, prices, courts, opening days, a Directions button and a Call button — one link you can share anywhere.",
  },
  {
    title: "Bookings without phone calls",
    text: "Players see your free slots in real time and book online. A booked slot disappears for everyone else, so no double bookings.",
  },
  {
    title: "Found by people ready to play",
    text: "Players search by sport, city and day. If you are open that day, your venue is in the results.",
  },
  {
    title: "A 3D look at your court",
    text: "Upload a 3D scan and players can walk around your court on their screen before they book.",
  },
  {
    title: "Discounts you control",
    text: "Set a usual price and a lower slot price. We show the saving as a badge on your venue — change it any time.",
  },
  {
    title: "Reviews that mean something",
    text: "Only players with a confirmed booking at your venue can rate it, so your stars come from real customers.",
  },
  {
    title: "Groups book more easily",
    text: "Players can split one booking with friends, each paying their own share. Less chasing for you.",
  },
  {
    title: "One dashboard for everything",
    text: "See today's bookings, what is pending and your confirmed revenue across all your venues and courts.",
  },
];

const STEPS = [
  {
    title: "Create an account",
    text: "Sign up and choose “Venue Owner”. It takes a minute.",
  },
  {
    title: "Tell us about your venue",
    text: "Fill one form: your details, the venue's address, size, price range and a few photos.",
  },
  {
    title: "We verify it",
    text: "Our team checks your application. You can follow its status from your account.",
  },
  {
    title: "Add your courts and go live",
    text: "Set each court's sport, price, opening hours and time slots. Players can book as soon as you save.",
  },
];

const NEEDS = [
  "Your full name, CNIC and phone number",
  "Venue name, address and city",
  "Venue size and your price range",
  "A few photos of the venue",
  "Business registration number (optional)",
];

const FAQS = [
  {
    q: "Can I list more than one venue?",
    a: "Yes. After your first venue, use “Add venue” in your dashboard. You will not be asked for your personal details again.",
  },
  {
    q: "Can I set my own prices and hours?",
    a: "Yes. Every court has its own price, opening days, hours and time slots. You can edit them whenever you like.",
  },
  {
    q: "What if I need to close for a while?",
    a: "Switch the venue to inactive from your dashboard. It is hidden from players and nothing is deleted — switch it back on when you reopen.",
  },
  {
    q: "Do I have to upload a 3D scan?",
    a: "No, it is optional. Courts work fine with photos only. A scan just gives players a better look.",
  },
  {
    q: "Who can leave a review?",
    a: "Only a player who has a confirmed booking at your venue.",
  },
];

const Page = () => {
  const { isLoggedIn, session, setshowsignup } = useSports();
  const role = session?.user.role as string | undefined;
  const isOwner = isLoggedIn && role === "OWNER";
  const isOther = isLoggedIn && !isOwner; // player or admin

  // Real numbers from the live venue list (hidden until there is something to show)
  const [stats, setStats] = useState<{ venues: number; sports: number; cities: number } | null>(null);
  useEffect(() => {
    listVenues()
      .then((venues) =>
        setStats({
          venues: venues.length,
          sports: new Set(venues.flatMap((v) => v.sports)).size,
          cities: new Set(venues.map((v) => v.city)).size,
        }),
      )
      .catch(() => setStats(null));
  }, []);

  // One call-to-action, depending on who is looking
  const cta = (onDark = false) =>
    isOwner ? (
      <Link href="/venueApplication" className={onDark ? "btn-accent" : "btn-primary"}>
        Add a venue
      </Link>
    ) : isOther ? (
      <p className={`text-sm ${onDark ? "text-white/70" : "text-muted"}`}>
        You are signed in with a {role === "ADMIN" ? "admin" : "player"} account. To list a venue, sign out
        and create a venue owner account.
      </p>
    ) : (
      <button type="button" onClick={() => setshowsignup(true)} className={onDark ? "btn-accent" : "btn-primary"}>
        List your venue
      </button>
    );

  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="page pb-0 pt-4 sm:pt-6">
        <div className="overflow-hidden rounded-3xl bg-forest text-white">
          <div className="grid gap-10 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <p className="eyebrow text-lime">For venue owners</p>
              <h1 className="display mt-4">
                Fill every <span className="text-lime">slot.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base text-white/80 sm:text-lg">
                Empty courts earn nothing. Put yours in front of players who are already
                looking for a place to play — and let them book it themselves.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {cta(true)}
                <a
                  href="#how"
                  className="btn-outline border-white/30 text-white hover:border-white hover:bg-sand hover:text-ink"
                >
                  See how it works
                </a>
              </div>
            </div>

            {/* Live numbers, only when there are venues */}
            {stats && stats.venues > 0 && (
              <dl className="grid grid-cols-3 gap-3 rounded-3xl border border-dashed border-white/25 p-5 text-center">
                {[
                  [stats.venues, stats.venues === 1 ? "venue live" : "venues live"],
                  [stats.sports, stats.sports === 1 ? "sport" : "sports"],
                  [stats.cities, stats.cities === 1 ? "city" : "cities"],
                ].map(([n, label]) => (
                  <div key={String(label)}>
                    <dd className="font-heading text-4xl font-black leading-none text-lime">{n}</dd>
                    <dt className="mt-2 text-xs uppercase tracking-wider text-white/70">{label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* What you get */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <p className="eyebrow">What you get</p>
          <h2 className="page-title mt-2">Everything a busy venue needs.</h2>
          <p className="mt-3 max-w-xl text-muted">
            No app to install and nothing to set up on your side. You get a page, a calendar and a dashboard.
          </p>

          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((b, i) => (
              <li
                key={b.title}
                className={`rounded-3xl p-5 ${
                  i === 1 ? "bg-lime text-coal" : i === 6 ? "bg-forest text-white" : "border border-line bg-sand"
                }`}
              >
                <span
                  className={`font-heading text-sm font-black ${
                    i === 6 ? "text-lime" : i === 1 ? "text-coal/50" : "text-muted"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-3 font-heading text-xl font-extrabold uppercase leading-tight tracking-tight">
                  {b.title}
                </h3>
                <p className={`mt-2 text-sm ${i === 6 ? "text-white/75" : i === 1 ? "text-coal/75" : "text-muted"}`}>
                  {b.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="page-title mt-2">Four steps to your first booking.</h2>
            <p className="mt-3 max-w-md text-muted">
              Most of it is one form. After approval you add your courts yourself and you are live.
            </p>

            <div className="card-lime mt-8">
              <p className="eyebrow text-coal/60">Have this ready</p>
              <ul className="mt-3 space-y-2">
                {NEEDS.map((n) => (
                  <li key={n} className="flex items-start gap-3 text-sm font-medium text-coal">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-forest" aria-hidden="true" />
                    {n}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <ol className="relative space-y-4 border-l-2 border-dashed border-line pl-8">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card relative">
                <span className="absolute -left-[3.05rem] top-5 flex h-9 w-9 items-center justify-center rounded-full bg-forest font-heading font-black text-lime">
                  {i + 1}
                </span>
                <h3 className="font-heading text-xl font-extrabold uppercase tracking-tight text-ink">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Control */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-8 rounded-3xl bg-mist/60 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="eyebrow">You stay in charge</p>
              <h2 className="page-title mt-2">Your venue, your rules.</h2>
              <p className="mt-4 max-w-md text-muted">
                We bring the players. You decide the prices, the hours and when you are open.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                ["Change prices any time", "Edit a court and the new price shows straight away."],
                ["Choose your hours", "Each court has its own days, hours and time slots."],
                ["Pause when you need to", "Hide a venue without losing its bookings or history."],
                ["Grow at your pace", "Add more courts and more venues under one account."],
              ].map(([title, text]) => (
                <li key={title} className="rounded-2xl bg-sand p-4">
                  <p className="text-sm font-semibold text-ink">{title}</p>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Questions */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4">
          <p className="eyebrow">Questions</p>
          <h2 className="page-title mt-2">Good to know.</h2>
          <div className="mt-6 space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-3xl border border-line bg-sand px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-ink">
                  {f.q}
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mist text-base transition group-open:rotate-45"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="pb-16 sm:pb-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="card-dark px-6 py-14 text-center sm:px-10 sm:py-20">
            <p className="eyebrow text-lime">Ready when you are</p>
            <h2 className="display mt-4 text-white">
              Open your <span className="text-lime">courts.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-white/75">
              Apply today. Once you are verified, add your courts and take your first online booking.
            </p>
            <div className="mt-8 flex justify-center">
              {cta(true)}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Page;
