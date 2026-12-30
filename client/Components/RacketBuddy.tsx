"use client";

import { useEffect, useRef, useState } from "react";

/* Khiladi No.1 mascot — the simple racket-head buddy (original character):
   plain oval head, cute dot eyes, tape-grip neck, stick arms and legs.
   `simple` renders just the head + grip (used on the 3D court demo).
   The pupils follow the mouse, and clicking the buddy makes it blink.
   Outline follows the current text colour, so it works in both themes. */
const RacketBuddy = ({
  className = "",
  pose = "wave",
  simple = false,
  width,
  height,
  greet = false,
}: {
  className?: string;
  pose?: "wave" | "cheer" | "racket";
  simple?: boolean;
  width?: number;
  height?: number;
  /** hop + racket wave once, shortly after mount (landing hero) */
  greet?: boolean;
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pupilsRef = useRef<SVGGElement | null>(null);
  const [blink, setBlink] = useState(false);
  const [jump, setJump] = useState(false);
  const jumpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blinkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pupils follow the cursor: small, smooth, direct DOM updates (no re-render).
  useEffect(() => {
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const svg = svgRef.current;
        const pupils = pupilsRef.current;
        if (!svg || !pupils) return;
        const r = svg.getBoundingClientRect();
        if (r.width === 0) return;
        // head centre, roughly
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height * 0.33;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const d = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, d / 200);
        const ox = (dx / d) * 3.5 * reach;
        const oy = (dy / d) * 2.5 * reach;
        pupils.setAttribute("transform", `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`);
      });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(
    () => () => {
      if (blinkTimer.current) clearTimeout(blinkTimer.current);
      if (jumpTimer.current) clearTimeout(jumpTimer.current);
    },
    [],
  );

  // Natural idle blink: every few seconds, eyes close for a moment.
  useEffect(() => {
    let open: ReturnType<typeof setTimeout>;
    let next: ReturnType<typeof setTimeout>;
    const schedule = () => {
      next = setTimeout(() => {
        setBlink(true);
        open = setTimeout(() => {
          setBlink(false);
          schedule();
        }, 160);
      }, 2800 + Math.random() * 3200); // 3–6 s, each buddy on its own rhythm
    };
    schedule();
    return () => {
      clearTimeout(next);
      clearTimeout(open);
    };
  }, []);

  // Say hello once on page load (hero only).
  useEffect(() => {
    if (!greet) return;
    const t = setTimeout(() => {
      setJump(true);
      jumpTimer.current = setTimeout(() => setJump(false), 620);
    }, 1100);
    return () => clearTimeout(t);
  }, [greet]);

  // Click: a happy little hop, with a blink on the way up.
  const doBlink = () => {
    setBlink(true);
    if (blinkTimer.current) clearTimeout(blinkTimer.current);
    blinkTimer.current = setTimeout(() => setBlink(false), 280);

    setJump(false);
    if (jumpTimer.current) clearTimeout(jumpTimer.current);
    // next frame, so re-clicking mid-hop restarts the animation
    requestAnimationFrame(() => setJump(true));
    jumpTimer.current = setTimeout(() => setJump(false), 620);
  };

  return (
    <svg
      ref={svgRef}
      viewBox={simple ? "36 8 88 122" : "0 0 160 170"}
      className={className}
      width={width}
      height={height}
      onClick={doBlink}
      style={jump ? { animation: "khellu-hop 600ms cubic-bezier(0.3, 1.2, 0.5, 1)" } : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <style>{`
        @keyframes khellu-swing {
          0%   { transform: rotate(0deg); }
          25%  { transform: rotate(-30deg); }
          55%  { transform: rotate(14deg); }
          80%  { transform: rotate(-6deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes khellu-hop {
          0%   { transform: translateY(0) scaleY(1); }
          18%  { transform: translateY(0) scaleY(0.86); }
          45%  { transform: translateY(-16%) scaleY(1.06); }
          70%  { transform: translateY(0) scaleY(0.94); }
          100% { transform: translateY(0) scaleY(1); }
        }
      `}</style>
      {/* arms: only when holding the racket (navbar) */}
      {!simple && pose === "racket" && (
        <>
          <path d="M50 100 Q34 110 32 126" />
          {/* arm + racket swing from the shoulder when Khellu is clicked */}
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "108px 94px",
              animation: jump ? "khellu-swing 620ms ease-in-out" : undefined,
            }}
          >
            <path d="M110 92 Q126 76 128 62" />
            <line x1="128" y1="62" x2="134" y2="46" />
            <ellipse cx="138" cy="32" rx="11" ry="15" transform="rotate(18 138 32)" />
            <g strokeWidth="2" opacity="0.8">
              <line x1="131" y1="26" x2="146" y2="36" />
              <line x1="133" y1="40" x2="142" y2="23" />
            </g>
          </g>
        </>
      )}

      {/* head: plain oval (the character from the design) */}
      <ellipse cx="80" cy="56" rx="38" ry="42" fill="#B5ED60" fillOpacity="0.14" />
      <ellipse cx="80" cy="56" rx="38" ry="42" />

      {/* cute dot eyes — the pupils follow the mouse; click = blink */}
      {blink ? (
        <g strokeWidth="4">
          <path d="M64 60 q6 5 12 0" />
          <path d="M86 60 q6 5 12 0" />
        </g>
      ) : (
        <g ref={pupilsRef} fill="currentColor" stroke="none">
          <circle cx="70" cy="61" r="5" />
          <circle cx="92" cy="61" r="5" />
        </g>
      )}
      <path d="M72 76 Q81 85 90 76" />

      {/* neck = grip with tape stripes */}
      <path d="M72 98 h16 v20 a8 8 0 0 1 -16 0 z" fill="#B5ED60" fillOpacity="0.25" />
      <path d="M72 98 v22 a8 8 0 0 0 16 0 V98" />

      {/* legs + feet */}
      {!simple && (
        <>
          <path d="M74 128 v14M86 128 v14" />
          <path d="M66 146 q8 -6 12 0M82 146 q8 -6 12 0" strokeWidth="6" />
        </>
      )}
    </svg>
  );
};

export default RacketBuddy;
