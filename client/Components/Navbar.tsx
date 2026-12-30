"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { authClient } from "@/lib/auth-client";
import { useSports } from "@/Context/SportsContext";
import { getApplicationStatus, OwnerStatus } from "@/services/venueApplication";
import Signout from "./Signout";
import BookNowMenu from "./BookNowMenu";
import HeldSlots from "./HeldSlots";
import ThemeToggle from "./ThemeToggle";
import RacketBuddy from "./RacketBuddy";
import PlayersNotifications from "./PlayersNotifications";
import { getProfile } from "@/services/playerProfile";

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
  // The landing hero is a rounded card now (like the dashboard banner), so the
  // navbar is the normal light bar on every page. The flag stays so the
  // transparent-over-photo styling is one line away if a full-bleed hero returns.
  const onHero = false;
  const [ownerStatus, setOwnerStatus] = useState<OwnerStatus | null>(null);
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu

  // Auto-hiding sticky header ("headroom"): slides up when you scroll down,
  // comes straight back when you scroll up.
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  useEffect(() => {
    lastY.current = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        const diff = y - lastY.current;
        // ignore tiny jitters and the bounce at the very top
        if (Math.abs(diff) < 6 || y < 80) {
          if (y < 80) setHidden(false);
          lastY.current = y;
          return;
        }
        setHidden(diff > 0);
        lastY.current = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);


  // Account dropdown (opens on avatar click)
  const [acctOpen, setAcctOpen] = useState(false);
  const acctRef = useRef<HTMLDivElement | null>(null);

  // While a menu is open the bar must stay put
  const stuck = menuOpen || acctOpen;

  // Close on outside click / Esc — standard dropdown behavior
  useEffect(() => {
    if (!acctOpen) return;
    const onDown = (e: MouseEvent) => {
      if (acctRef.current && !acctRef.current.contains(e.target as Node)) {
        setAcctOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAcctOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [acctOpen]);

  const handleLogout = async () => {
    setAcctOpen(false);
    try {
      await authClient.signOut();
      toast.success("Logged out");
      router.push("/");
    } catch {
      toast.error("Logout failed");
    }
  };

  const role = session?.user.role as "PLAYER" | "OWNER" | "ADMIN" | undefined;
  const isOwner = isLoggedIn && role === "OWNER";
  const isPlayer = isLoggedIn && role === "PLAYER";

  // The player's profile photo for the avatar button
  const [picture, setPicture] = useState<string | null>(null);
  useEffect(() => {
    if (!isPlayer) {
      setPicture(null);
      return;
    }
    let cancelled = false;
    getProfile()
      .then(({ profile }) => {
        if (!cancelled) setPicture(profile?.profilePicture ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isPlayer, session?.user.id]);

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
    <header
      className={`${
        onHero
          ? "absolute inset-x-0 top-0 z-40 bg-gradient-to-b from-coal/60 via-coal/20 to-transparent"
          : "sticky top-0 z-40 border-b border-line bg-cream/85 backdrop-blur"
      } transition-transform duration-300 ${
        hidden && !stuck ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
        {/* Logo → user ke role ka home */}
        <Link
          href={homeHref}
          className={`inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight ${
            onHero ? "text-white" : "text-ink"
          }`}
        >
          <RacketBuddy pose="racket" className="h-9 w-auto" />
          Khellu
        </Link>

        {/* Center links */}
        <ul className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <li key={l.label}>
              {l.href === "/venues" && !onHero ? (
                <BookNowMenu />
              ) : (
                <Link
                  href={l.href}
                  className={`text-sm font-medium transition ${
                    onHero ? "text-white/80 hover:text-white" : "text-muted hover:text-ink"
                  }`}
                >
                  {l.label}
                </Link>
              )}
            </li>
          ))}
        </ul>

        {/* Right side */}
        <div className="flex items-center gap-0.5 sm:gap-1.5">
          <ThemeToggle onHero={onHero} />
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-pill border md:hidden ${
              onHero ? "border-white/30 bg-white/10 text-white backdrop-blur" : "border-line bg-sand text-ink"
            }`}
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
              {isPlayer ? (
                <>
                  <Link
                    href="/saved"
                    aria-label="Saved venues"
                    title="Saved venues"
                    className="hidden h-9 w-9 items-center justify-center rounded-pill text-muted transition hover:bg-mist hover:text-ink sm:inline-flex"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
                    </svg>
                  </Link>
                  <HeldSlots />
                  <PlayersNotifications />
                  {/* Avatar → account dropdown (standard practice: menu, not a direct link) */}
                  <div className="relative" ref={acctRef}>
                    <button
                      type="button"
                      onClick={() => setAcctOpen((o) => !o)}
                      aria-label="Account menu"
                      aria-haspopup="menu"
                      aria-expanded={acctOpen}
                      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-pill border py-1 pl-1 pr-3 transition ${
                        onHero
                          ? "border-white/30 bg-white/10 backdrop-blur hover:border-white"
                          : "border-line bg-sand hover:border-ink"
                      }`}
                    >
                      <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full">
                        {picture ? (
                          <img src={picture} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center bg-forest font-heading text-sm font-black uppercase text-lime">
                            {session?.user?.name?.charAt(0) || "P"}
                          </span>
                        )}
                      </span>
                      {/* hamburger */}
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        aria-hidden="true"
                        className={onHero ? "text-white" : "text-ink"}
                      >
                        <path d="M4 7h16M4 12h16M4 17h16" />
                      </svg>
                    </button>

                    {acctOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-3xl border border-line bg-sand shadow-2xl"
                      >
                        {/* Who is signed in — clicking it also opens My account */}
                        <Link
                          href="/account"
                          role="menuitem"
                          onClick={() => setAcctOpen(false)}
                          className="block border-b border-line px-4 py-3 transition hover:bg-mist"
                        >
                          <p className="truncate text-sm font-semibold text-ink">
                            {session?.user?.name || "Player"}
                          </p>
                          <p className="truncate text-xs text-muted">{session?.user?.email}</p>
                        </Link>

                        <div className="py-1">
                          {[
                            { label: "My account", href: "/account" },
                            { label: "My bookings", href: "/account?tab=bookings" },
                            { label: "Profile", href: "/account?tab=profile" },
                          ].map((item) => (
                            <Link
                              key={item.label}
                              href={item.href}
                              role="menuitem"
                              onClick={() => setAcctOpen(false)}
                              className="block px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-mist"
                            >
                              {item.label}
                            </Link>
                          ))}
                        </div>

                        <div className="border-t border-line py-1">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="block w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 transition hover:bg-mist"
                          >
                            Sign out
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span className="chip-active hidden sm:inline-flex">
                    {role === "OWNER" ? "Owner" : "Admin"}
                  </span>
                  <Signout />
                </>
              )}
            </>
          ) : (
            <>
              <button
                onClick={() => setshowsignin(true)}
                className={`btn-ghost hidden sm:inline-flex ${onHero ? "text-white hover:bg-white/10 hover:text-white" : ""}`}
              >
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
        <ul
          className={`space-y-1 border-t px-4 py-3 md:hidden ${
            onHero ? "border-white/15 bg-coal/90 backdrop-blur" : "border-line"
          }`}
        >
          {links.map((l) => (
            <li key={l.label}>
              <Link
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className={`block rounded-2xl px-3 py-2.5 text-sm font-medium transition ${
                  onHero ? "text-white hover:bg-white/10" : "text-ink hover:bg-mist"
                }`}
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
                className={`block w-full rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                  onHero ? "text-white hover:bg-white/10" : "text-ink hover:bg-mist"
                }`}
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
