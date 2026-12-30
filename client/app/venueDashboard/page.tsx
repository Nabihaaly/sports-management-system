"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AddCourts from "@/Components/AddCourt";
import {
  getMyVenues,
  OwnerVenue,
  setVenueActive,
  setVenueContact,
} from "@/services/courts";
import toast from "react-hot-toast";
import RequireRole from "@/Components/RequireRole";
import RacketBuddy from "@/Components/RacketBuddy";
import Reveal from "@/Components/Reveal";
import { useSports } from "@/Context/SportsContext";

import ImagePicker from "@/Components/ImagePicker";
import {
  setVenueImages,
  uploadVenueImages,
} from "@/services/venueApplication";

const Page = () => {
  const { session } = useSports();
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "owner";

  const [venues, setVenues] = useState<OwnerVenue[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState("");

  const loadVenues = useCallback(async () => {
    try {
      const data = await getMyVenues();
      setVenues(data);

      setSelectedId((current) =>
        data.some((v) => v.id === current)
          ? current
          : data[0]?.id ?? ""
      );

      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load venues"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVenues();
  }, [loadVenues]);

  const selectedVenue = venues.find(
    (v) => v.id === selectedId
  );

  const totalCourts = venues.reduce((n, v) => n + v.courts.length, 0);

  const toggleVenueActive = async () => {
    if (!selectedVenue) return;

    const next = !selectedVenue.isActive;

    const message = next
      ? `Activate "${selectedVenue.venueName}" and all its courts?`
      : `Deactivate "${selectedVenue.venueName}" and all its courts?`;

    if (!window.confirm(message)) return;

    setToggling(true);

    try {
      await setVenueActive(selectedVenue.id, next);
      await loadVenues();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setToggling(false);
    }
  };

  return (
    <RequireRole role="OWNER">
      <div className="page space-y-10">
        {/* Salam banner — same shape as the player dashboard */}
        <div className="relative overflow-hidden rounded-3xl bg-forest text-white">
          <img
            src="/images/hero-court.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-forest-deep/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-coal/80 via-transparent to-coal/30" />

          <div className="relative flex flex-col justify-between gap-8 px-6 py-8 sm:min-h-[300px] sm:px-10 sm:py-10">
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="hero-in text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70" style={{ "--i": 0 } as React.CSSProperties}>
                  Owner dashboard
                </p>
                <h1 className="hero-in mt-2 font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">
                  Salam,
                  <br />
                  <span className="text-lime">{firstName}.</span>
                </h1>
                <p className="hero-in mt-3 max-w-sm text-sm text-white/85" style={{ "--i": 1 } as React.CSSProperties}>
                  {loading
                    ? "Loading your venues\u2026"
                    : selectedVenue
                      ? `Managing ${selectedVenue.venueName} \u2014 courts, photos and availability.`
                      : "Add your first venue to start taking bookings."}
                </p>
              </div>

              {/* Right-side list, like the player dashboard */}
              <nav aria-label="Your venues" className="hero-in hidden shrink-0 pt-2 text-right md:block" style={{ "--i": 2 } as React.CSSProperties}>
                <ul className="space-y-4 text-sm font-semibold">
                  {[
                    {
                      tag: "Your venues",
                      label: loading
                        ? "\u2026"
                        : `${venues.length} listed \u00b7 ${totalCourts} court${totalCourts === 1 ? "" : "s"}`,
                      href: "#your-venues",
                    },
                    { tag: "Bookings", label: "See who is coming", href: "/ownerBookings" },
                    { tag: "Tournaments", label: "Packages and offers", href: "/tournaments/offers" },
                  ].map((item) => (
                    <li key={item.tag}>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                        {item.tag}
                      </p>
                      <Link
                        href={item.href}
                        className="group mt-0.5 inline-flex max-w-[16rem] items-center gap-2 text-white/90 transition hover:text-lime"
                      >
                        <span className="truncate">{item.label}</span>
                        <span className="shrink-0 text-lime transition group-hover:-translate-x-0.5" aria-hidden="true">
                          ◂
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {/* glass stat bar */}
            <div className="hero-in flex w-full max-w-2xl flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-white/15 bg-white/10 px-6 py-4 backdrop-blur-md" style={{ "--i": 3 } as React.CSSProperties}>
              {[
                { label: "Venue", value: selectedVenue ? selectedVenue.venueName : "None yet" },
                {
                  label: "Courts",
                  value: selectedVenue
                    ? `${selectedVenue.courts.length} court${selectedVenue.courts.length === 1 ? "" : "s"}`
                    : "\u2014",
                },
                {
                  label: "Status",
                  value: selectedVenue ? (selectedVenue.isActive ? "Active" : "Inactive") : "\u2014",
                },
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">
                    <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                    {item.label}
                  </p>
                  <p className="mt-0.5 max-w-[14rem] truncate text-sm font-semibold text-white">{item.value}</p>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setShowModal(true)}
                disabled={!selectedVenue || !selectedVenue.isActive}
                className="ml-auto inline-flex items-center bg-lime py-2.5 pl-7 pr-6 text-sm font-bold text-coal transition hover:bg-lime-dark disabled:cursor-not-allowed disabled:opacity-50 [clip-path:polygon(16px_0,100%_0,100%_100%,0_100%,0_50%)]"
              >
                Add court
              </button>
            </div>

            <div className="hero-in absolute bottom-6 right-8 hidden lg:block" style={{ "--i": 4 } as React.CSSProperties}>
              <RacketBuddy pose="racket" greet className="h-28 w-auto text-white" />
            </div>
          </div>
        </div>

        {/* Quick links */}
        <div className="flex flex-wrap gap-2">
          <Link href="/ownerBookings" className="btn-outline">View bookings</Link>
          <Link href="/tournaments" className="btn-outline">View tournaments</Link>
          <Link href="/tournaments/offers" className="btn-outline">Tournament offers</Link>
          <Link href="/venueApplication" className="btn-ghost">+ Add venue</Link>
        </div>

        {/* Venue selector */}
        {venues.length > 1 && (
          <div id="your-venues" className="scroll-mt-24 space-y-2">
            <p className="eyebrow">Your venues</p>

            <div className="flex flex-wrap gap-2">
              {venues.map((venue) => (
                <button
                  key={venue.id}
                  type="button"
                  onClick={() => setSelectedId(venue.id)}
                  aria-pressed={venue.id === selectedId}
                  className={
                    venue.id === selectedId
                      ? "chip-active"
                      : "chip"
                  }
                >
                  {venue.venueName}
                  <span className="ml-1.5 text-muted">
                    · {venue.city}
                  </span>

                  {!venue.isActive && (
                    <span className="ml-1.5 text-danger">
                      · Inactive
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div
            className="space-y-4"
            aria-busy="true"
            aria-live="polite"
          >
            <div className="h-56 animate-pulse rounded-3xl bg-mist" />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-64 animate-pulse rounded-3xl bg-mist" />
              <div className="h-64 animate-pulse rounded-3xl bg-mist" />
              <div className="h-64 animate-pulse rounded-3xl bg-mist" />
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        {!loading && !error && venues.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
              No approved venues yet
            </p>

            <p className="mt-2 text-sm text-muted">
              Once your application is approved, your venue will show up here.
            </p>
          </div>
        )}

        {selectedVenue && (
          <div className="space-y-10">
            {/* Selected venue panel */}
            <Reveal as="section" className="card overflow-hidden p-0">
              <div className="relative h-48 w-full overflow-hidden bg-forest sm:h-64">
                {selectedVenue.images?.[0] ? (
                  <img
                    src={selectedVenue.images[0]}
                    alt={selectedVenue.venueName}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="font-heading text-sm font-bold uppercase tracking-[0.2em] text-lime">
                      No photos yet
                    </p>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-coal/80 via-coal/20 to-transparent" />

                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  <span className="chip bg-white/90 text-ink">
                    {selectedVenue.city}
                  </span>

                  {!selectedVenue.isActive && (
                    <span className="badge-danger">
                      Inactive
                    </span>
                  )}
                </div>

                <h2 className="absolute bottom-4 left-4 right-4 font-heading text-3xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-4xl">
                  {selectedVenue.venueName}
                </h2>
              </div>

              <div className="space-y-6 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-3">
                    <p className="text-sm text-muted">
                      {selectedVenue.address}, {selectedVenue.city}
                    </p>

                    {selectedVenue.description && (
                      <p className="max-w-2xl text-sm text-ink">
                        {selectedVenue.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <span className="chip">
                        Size: {selectedVenue.sizeOfVenue}
                      </span>

                      <span className="chip">
                        Price range: {selectedVenue.courtsPriceRange}
                      </span>
                    </div>

                    {/* Public contact number (players see it on the venue page) */}
                    <form
                      key={selectedVenue.id}
                      className="flex flex-wrap items-end gap-2 pt-1"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const value = String(
                          new FormData(e.currentTarget).get("contactPhone") ?? ""
                        );
                        try {
                          await setVenueContact(selectedVenue.id, value);
                          toast.success(
                            value.trim()
                              ? "Contact number saved"
                              : "Contact number removed"
                          );
                          await loadVenues();
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not save the number"
                          );
                        }
                      }}
                    >
                      <div>
                        <label htmlFor="venue-contact" className="label">
                          Contact number
                        </label>
                        <input
                          id="venue-contact"
                          name="contactPhone"
                          type="tel"
                          defaultValue={selectedVenue.contactPhone ?? ""}
                          placeholder="+92 300 1234567"
                          className="input w-56"
                        />
                      </div>
                      <button type="submit" className="btn-outline">
                        Save
                      </button>
                    </form>
                  </div>

                  <button
                    type="button"
                    onClick={toggleVenueActive}
                    disabled={toggling}
                    className={
                      selectedVenue.isActive
                        ? "btn-danger"
                        : "btn-outline"
                    }
                  >
                    {toggling
                      ? "Updating..."
                      : selectedVenue.isActive
                        ? "Deactivate venue"
                        : "Activate venue"}
                  </button>
                </div>

                <div className="space-y-3 border-t border-line pt-5">
                  <div>
                    <h3 className="eyebrow">Photos</h3>

                    <p className="mt-1 text-xs text-muted">
                      First photo is the cover players see.
                    </p>
                  </div>

                  <ImagePicker
                    images={selectedVenue.images ?? []}
                    onChange={async (images) => {
                      await setVenueImages(
                        selectedVenue.id,
                        images
                      );
                      await loadVenues();
                    }}
                    upload={uploadVenueImages}
                  />
                </div>
              </div>
            </Reveal>

            {/* Courts */}
            <section className="space-y-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">Courts</p>

                  <h3 className="section-title">
                    {selectedVenue.courts.length}{" "}
                    {selectedVenue.courts.length === 1
                      ? "court"
                      : "courts"}
                  </h3>
                </div>
              </div>

              {selectedVenue.courts.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-line p-10 text-center">
                  <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
                    No courts yet
                  </p>

                  <p className="mt-2 text-sm text-muted">
                    Add your first court to start taking bookings.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedVenue.courts.map((court) => (
                    <Link
                      key={court.id}
                      href={`ViewCourts/${court.id}`}
                      className={`group card flex flex-col overflow-hidden p-0 transition hover:-translate-y-0.5 hover:border-ink ${
                        !court.isActive ? "opacity-60" : ""
                      }`}
                    >
                      <div className="relative h-44 w-full overflow-hidden">
                        {court.images?.[0] ? (
                          <img
                            src={court.images[0]}
                            alt={court.courtName}
                            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-forest">
                            <p className="font-heading text-xs font-bold uppercase tracking-[0.2em] text-lime">
                              No photos yet
                            </p>
                          </div>
                        )}

                        <div className="absolute left-3 top-3 flex gap-2">
                          <span className="chip bg-white/90 text-ink">
                            {court.courtType === "INDOOR"
                              ? "Indoor"
                              : "Outdoor"}
                          </span>

                          {!court.isActive && (
                            <span className="badge-danger">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col gap-2 p-5">
                        <h4 className="font-heading text-xl font-black uppercase leading-[0.95] tracking-tight text-ink">
                          {court.courtName}
                        </h4>

                        <p className="line-clamp-2 text-sm text-muted">
                          {court.description || "No description"}
                        </p>

                        <p className="mt-auto pt-2 text-xs font-semibold text-muted transition group-hover:text-ink">
                          View court &rarr;
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {showModal && selectedVenue && (
          <AddCourts
            venueId={selectedVenue.id}
            venueName={selectedVenue.venueName}
            onClose={() => setShowModal(false)}
            onCreated={loadVenues}
          />
        )}
      </div>
    </RequireRole>
  );
};

export default Page;