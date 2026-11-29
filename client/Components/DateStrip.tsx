"use client";

import { useState } from "react";
import { addDays, fromISO, lastBookableISO, todayISO } from "@/lib/dates";

type Props = {
  value: string;                       // selected YYYY-MM-DD
  onChange: (iso: string) => void;
  isDisabled?: (iso: string) => boolean; // e.g. court closed that weekday
  weeksAhead?: number;                 // how far the arrows can go (default 8 weeks)
};
// Days after 31 Dec are always off: the backend only takes bookings in the current year.

// A row of 7 day tiles starting today, with arrows to move a week at a time.
const DateStrip = ({ value, onChange, isDisabled, weeksAhead = 8 }: Props) => {
  const today = todayISO();
  const lastDay = lastBookableISO();
  // which week (0 = this week) the selected date falls in
  const initialWeek = Math.max(
    0,
    Math.floor((fromISO(value).getTime() - fromISO(today).getTime()) / (7 * 86400000)),
  );
  const [week, setWeek] = useState(Math.min(initialWeek, weeksAhead - 1));

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, week * 7 + i));
  const monthLabel = fromISO(days[0]).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const arrow =
    "inline-flex h-8 w-8 items-center justify-center rounded-pill border border-line bg-white text-ink transition hover:bg-mist disabled:opacity-40";

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">{monthLabel}</p>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setWeek((w) => Math.max(0, w - 1))}
            disabled={week === 0}
            aria-label="Previous week"
            className={arrow}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setWeek((w) => Math.min(weeksAhead - 1, w + 1))}
            disabled={week >= weeksAhead - 1 || addDays(today, (week + 1) * 7) > lastDay}
            aria-label="Next week"
            className={arrow}
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((iso) => {
          const d = fromISO(iso);
          const selected = iso === value;
          const disabled = iso > lastDay || (isDisabled?.(iso) ?? false);
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onChange(iso)}
              disabled={disabled}
              aria-pressed={selected}
              aria-label={d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
              className={`flex flex-col items-center rounded-2xl border px-1 py-2 transition ${
                selected
                  ? "border-ink bg-ink text-white"
                  : disabled
                    ? "border-transparent bg-mist/50 text-muted/50"
                    : "border-line bg-white text-ink hover:border-ink"
              }`}
            >
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${selected ? "text-lime" : "text-muted"} ${disabled ? "text-muted/50" : ""}`}>
                {iso === today ? "Today" : d.toLocaleDateString("en-GB", { weekday: "short" })}
              </span>
              <span className="font-heading text-xl font-black leading-tight">{d.getDate()}</span>
              <span className="text-[10px] uppercase tracking-wider opacity-70">
                {d.toLocaleDateString("en-GB", { month: "short" })}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default DateStrip;
