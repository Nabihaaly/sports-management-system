"use client";

import { useCallback, useRef, useState } from "react";

type Props = {
  images: string[];
  name: string; // used for alt text and the empty state
};

// Venue photos: one large photo with a counter, arrows, swipe and a thumbnail rail.
const PhotoSlider = ({ images, name }: Props) => {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const count = images.length;

  const go = useCallback(
    (step: number) => setIndex((i) => (i + step + count) % count),
    [count],
  );

  if (count === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-3xl bg-forest">
        <span className="font-heading text-7xl font-black uppercase text-white/15">{name.charAt(0)}</span>
      </div>
    );
  }

  const round =
    "flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-lg text-ink transition hover:bg-white";

  return (
    <div className="grid gap-2 lg:grid-cols-[1fr_5.5rem]">
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-forest"
        role="group"
        aria-roledescription="carousel"
        aria-label={`${name} photos`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (count < 2) return;
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          if (startX.current === null || count < 2) return;
          const dx = e.clientX - startX.current;
          startX.current = null;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        }}
      >
        {images.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={i === index ? `${name} photo ${i + 1} of ${count}` : ""}
            aria-hidden={i !== index}
            draggable={false}
            className={`absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-500 ${
              i === index ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}

        <span className="absolute left-4 top-4 rounded-pill bg-ink/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
          {index + 1} / {count}
        </span>

        {count > 1 && (
          <div className="absolute bottom-4 right-4 flex gap-2">
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={round}>
              ‹
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className={round}>
              ›
            </button>
          </div>
        )}
      </div>

      {/* Thumbnails: a row on phones, a column on desktop */}
      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto lg:max-h-full lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition lg:h-[4.2rem] lg:w-full ${
                i === index ? "border-ink" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default PhotoSlider;
