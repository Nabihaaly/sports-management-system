"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { listVenues } from "@/services/publicVenues";

// Navbar item that looks like the other links. Hovering it (or focusing it with
// the keyboard) opens a small panel to jump straight to a sport on /venues.
// Clicking the link itself goes to /venues. Sports come from the real venues.
const BookNowMenu = () => {
  const [open, setOpen] = useState(false);
  const [sports, setSports] = useState<string[] | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // small delay so the panel does not close while the mouse moves onto it
  const hideSoon = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  // Load the sports the first time the panel opens
  useEffect(() => {
    if (!open || sports !== null) return;
    listVenues()
      .then((venues) => setSports(Array.from(new Set(venues.flatMap((v) => v.sports))).sort()))
      .catch(() => setSports([]));
  }, [open, sports]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={show}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <Link
        href="/venues"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(false)}
        className={`inline-flex items-center gap-1 text-sm font-medium transition hover:text-ink ${
          open ? "text-ink" : "text-muted"
        }`}
      >
        Book now
        <span aria-hidden="true" className={`text-[10px] transition ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </Link>

      {open && (
        // pt-3 (not a margin) keeps the hover area joined to the link
        <div className="absolute left-1/2 top-full z-50 w-72 -translate-x-1/2 pt-3">
          <div role="menu" className="rounded-3xl border border-line bg-sand p-4 shadow-2xl">
            <p className="eyebrow">Pick a sport</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {sports === null ? (
                [0, 1, 2].map((i) => <span key={i} className="h-7 w-16 animate-pulse rounded-pill bg-mist" />)
              ) : sports.length === 0 ? (
                <p className="text-sm text-muted">No sports listed yet.</p>
              ) : (
                sports.map((s) => (
                  <Link
                    key={s}
                    role="menuitem"
                    href={`/venues?sport=${encodeURIComponent(s)}`}
                    onClick={() => setOpen(false)}
                    className="chip px-3.5 py-1.5 text-sm hover:border-ink"
                  >
                    {s}
                  </Link>
                ))
              )}
            </div>
            <Link
              role="menuitem"
              href="/venues"
              onClick={() => setOpen(false)}
              className="mt-4 flex items-center justify-between rounded-2xl bg-forest px-4 py-3 text-sm font-semibold text-white transition hover:bg-forest-deep"
            >
              See all venues
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookNowMenu;
