"use client";

import { useEffect, useState } from "react";
import RacketBuddy from "./RacketBuddy";

// Welcome splash: a full-colour screen with Khellu (racket in hand) and the
// slogan, shown once per browser session, then the site opens underneath.
const SplashScreen = () => {
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("khellu_splash") === "1") return;
    } catch {
      /* private mode: still show it once */
    }
    setShow(true);
    setLeaving(false);
    const t1 = setTimeout(() => setLeaving(true), 1900);
    const t2 = setTimeout(() => {
      setShow(false);
      // mark as seen only when it actually finished (StrictMode-safe)
      try {
        sessionStorage.setItem("khellu_splash", "1");
      } catch {}
    }, 2400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!show) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-lime transition-opacity duration-500 ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
    >
      <style>{`
        @keyframes khellu-pop {
          0% { transform: scale(0.6) translateY(24px); opacity: 0; }
          60% { transform: scale(1.08) translateY(-4px); opacity: 1; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes khellu-rise {
          0% { transform: translateY(14px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
      `}</style>
      <div style={{ animation: "khellu-pop 700ms cubic-bezier(0.34,1.4,0.5,1) both" }}>
        <RacketBuddy pose="racket" className="h-44 w-auto text-coal sm:h-52" />
      </div>
      <p
        className="mt-6 font-heading text-4xl font-extrabold tracking-tight text-coal sm:text-5xl"
        style={{ animation: "khellu-rise 500ms ease-out 350ms both" }}
      >
        Khellu
      </p>
      <p
        className="mt-1 text-sm font-semibold uppercase tracking-[0.25em] text-coal/70"
        style={{ animation: "khellu-rise 500ms ease-out 550ms both" }}
      >
        Your Khiladi No.1
      </p>
    </div>
  );
};

export default SplashScreen;
