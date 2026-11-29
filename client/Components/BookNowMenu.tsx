"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { listVenues } from "@/services/publicVenues";

// Navbar item: opens a small panel to jump straight to a sport on /venues.
// Sports are read from the real venues the first time the panel opens.
const BookNowMenu = () => {
  const [open, setOpen] = useState(false);
  const [sports, setSports] = useState<string[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || sports !== null) return;
    listVenues()
      .then((venues) => setSports(Array.from(new Set(venues.flatMap((v) => v.sports))).sort()))
      .catch(() => setSports([]));
  }, [open, sports]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-2 rounded-pill border px-4 py-2 text-sm font-semibold transition ${
          open ? "border-ink bg-ink text-white" : "border-ink/15 text-ink hover:border-ink"
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
        Book now
        <span aria-hidden="true" className={`text-xs transition ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-1/2 top-full z-50 mt-3 w-72 -translate-x-1/2 rounded-3xl border border-line bg-sand p-4 shadow-2xl"
        >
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
      )}
    </div>
  );
};

export default BookNowMenu;
