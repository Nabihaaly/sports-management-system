"use client";

import { useState } from "react";
import RacketBuddy from "./RacketBuddy";

// Khellu peeking out of the footer line: face + racket show, legs are behind
// the line. Click Khellu → he hops fully out (click again → hides back).
// Click anywhere on the strip → he comes out and walks to that spot.
// Lives in the footer, so he is on every page.
const FooterKhellu = () => {
  const [x, setX] = useState(26); // % along the line
  const [out, setOut] = useState(false);

  const walkTo = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setX(Math.min(94, Math.max(6, pct)));
    setOut(true);
  };

  return (
    <div
      onClick={walkTo}
      className="relative mx-auto h-16 w-full max-w-6xl cursor-pointer overflow-hidden px-4"
      title="Click the line — Khellu walks there"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOut((v) => !v);
        }}
        aria-label={out ? "Hide Khellu" : "Show Khellu"}
        aria-pressed={out}
        title={out ? "Hide Khellu" : "Poke Khellu"}
        className="absolute top-0 cursor-pointer"
        style={{
          left: `${x}%`,
          // resting: whole face + grip visible, legs behind the footer line
          transform: out
            ? "translate(-50%, -2%) rotate(0deg)"
            : "translate(-50%, 24%) rotate(-9deg)",
          transition:
            "left 900ms cubic-bezier(0.4, 0, 0.2, 1), transform 550ms cubic-bezier(0.34, 1.4, 0.5, 1)",
        }}
      >
        <RacketBuddy pose="racket" className="h-24 w-auto text-ink" />
      </button>
    </div>
  );
};

export default FooterKhellu;
