"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSports } from "@/Context/SportsContext";
import { getApplicationStatus, OwnerStatus } from "@/services/venueApplication";
import Signout from "./Signout";
import BookNowMenu from "./BookNowMenu";

// Guest links: "Book now" (venues page, with a sport dropdown) + landing sections.
// 3D view has no link of its own — it is part of the venue page.
const LINKS = {
  guest: [
    { label: "Book now", href: "/venues" },
    { label: "Find a rival", href: "/#rivals" },
    { label: "List your venue", href: "/listYourVenue" },
  ],
  PLAYER: [
    { label: "Book now", href: "/venues" }, // same sport menu as the landing page
    { label: "Play", href: "/dashboard" },
    { label: "Tournaments", href: "/player/tournaments" },
    { label: "Rewards", href: "/player/rewards" },
    { label: "Go Live", href: "/live" },
    { label: "My Profile", href: "/Profile" },
  ],
  OWNER: [
    { label: "Dashboard", href: "/venueDashboard" },
    { label: "Bookings", href: "/ownerBookings" },
    { label: "Add venue", href: "/venueApplication" },
  ],
  ADMIN: [{ label: "Applications", href: "/admin" }],
};

const Navbar = () => {
  const { setshowsignin, setshowsignup, session, isLoggedIn } =
    useSports();
  const router = useRouter();
  const [ownerStatus, setOwnerStatus] = useState<OwnerStatus | null>(null);
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu

  const role = session?.user.role as "PLAYER" | "OWNER" | "ADMIN" | undefined;
  const isOwner = isLoggedIn && role === "OWNER";

  useEffect(() => {
    if (!isOwner) {
      setOwnerStatus(null);
      return;
    }
    let cancelled = false;
    getApplicationStatus()
      .then(({ status }) => {
        if (!cancelled) setOwnerStatus(status);
      })
      .catch(() => {
        if (!cancelled) setOwnerStatus(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOwner, session?.user.id]);

  // Owner jab tak approved nahi, uska "home" application/status page hai (venueDashboard nahi)
  const ownerHome =
    ownerStatus === "APPROVED"
      ? "/venueDashboard"
      : ownerStatus === null
        ? "/venueApplication"
        : "/applicationStatus";

  const homeHref = !isLoggedIn || !role
    ? "/"
    : role === "OWNER"
      ? ownerHome
      : role === "ADMIN"
        ? "/admin"
        : "/dashboard";

  const links =
    !isLoggedIn || !role
      ? LINKS.guest
      : isOwner && ownerStatus !== "APPROVED"
        ? [{ label: ownerStatus === null ? "Application" : "Application Status", href: ownerHome }]
        : LINKS[role];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/85 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
        {/* Logo → user ke role ka home */}
        <Link
          href={homeHref}
          className="inline-flex items-center gap-2 font-heading text-xl font-black uppercase tracking-tight text-ink"
        >
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-lime" aria-hidden="true" />
          Court Connect
        </Link>

        {/* Center links */}
        <ul className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <li key={l.label}>
              {l.href === "/venues" ? (
                <BookNowMenu />
              ) : (
                <Link
                  href={l.href}
                  className="text-sm font-medium text-muted transition hover:text-ink"
                >
                  {l.label}
                </Link>
              )}
            </li>
          ))}
        </ul>

        {/* Right side */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-pill border border-line bg-white text-ink md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
          {isLoggedIn ? (
            <>
              {isOwner && ownerStatus === null && (
                <button onClick={() => router.push("/venueApplication")} className="btn-outline">
                  Fill application
                </button>
              )}
              {isOwner && (ownerStatus === "PENDING" || ownerStatus === "REJECTED") && (
                <button onClick={() => router.push("/applicationStatus")} className="btn-outline">
                  Check status
                </button>
              )}
              <span className="chip-active hidden sm:inline-flex">
                {role === "OWNER" ? "Owner" : role === "ADMIN" ? "Admin" : "Player"}
              </span>
              <Signout />
            </>
          ) : (
            <>
              <button onClick={() => setshowsignin(true)} className="btn-ghost hidden sm:inline-flex">
                Login
              </button>
              <button onClick={() => setshowsignup(true)} className="btn-primary">
                Sign Up
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Mobile links */}
      {menuOpen && (
        <ul className="space-y-1 border-t border-line px-4 py-3 md:hidden">
          {links.map((l) => (
            <li key={l.label}>
              <Link
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-2xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-mist"
              >
                {l.label}
              </Link>
            </li>
          ))}
          {!isLoggedIn && (
            <li className="sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setshowsignin(true);
                }}
                className="block w-full rounded-2xl px-3 py-2.5 text-left text-sm font-semibold text-ink transition hover:bg-mist"
              >
                Login
              </button>
            </li>
          )}
        </ul>
      )}

    </header>
  );
};

export default Navbar;
