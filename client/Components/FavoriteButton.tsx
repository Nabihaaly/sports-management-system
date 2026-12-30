"use client";

import { useFavorites } from "@/lib/useFavorites";

const Heart = ({ filled }: { filled: boolean }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
  </svg>
);

// Heart to save / un-save a venue.
//  icon = round button for cards (place it OUTSIDE any <Link>, e.g. absolutely positioned)
//  pill = button with text for the venue page
const FavoriteButton = ({
  venueId,
  variant = "icon",
  className = "",
}: {
  venueId: string;
  variant?: "icon" | "pill";
  className?: string;
}) => {
  const { has, toggle, showHeart, ready } = useFavorites();
  if (!showHeart) return null;

  const saved = ready && has(venueId);
  const label = saved ? "Remove from saved venues" : "Save this venue";

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={() => toggle(venueId)}
        aria-pressed={saved}
        className={`btn-outline ${saved ? "!border-danger !text-danger" : ""} ${className}`}
      >
        <span className="mr-1.5 inline-flex align-middle"><Heart filled={saved} /></span>
        {saved ? "Saved" : "Save"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggle(venueId)}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      // bg is always white, so the heart must always be dark: `coal` stays
      // dark in both themes (`ink` flips to cream in dark mode and vanished)
      className={`z-10 inline-flex h-9 w-9 items-center justify-center rounded-pill bg-white/90 shadow-sm backdrop-blur transition hover:scale-110 active:scale-95 ${
        saved ? "text-danger" : "text-coal"
      } ${className}`}
    >
      <Heart filled={saved} />
    </button>
  );
};

export default FavoriteButton;
