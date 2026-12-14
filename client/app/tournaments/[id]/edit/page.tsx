"use client";

import RequireRole from "@/Components/RequireRole";
import {
  getOwnerTournamentPackage,
  getOwnerTournamentVenues,
  updateTournamentPackage,
  TournamentVenue,
  CreateTournamentPayload,
} from "@/services/Tournaments";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const Page = () => {
  const params = useParams();
  const router = useRouter();
  const packageId = params.id as string;

  const [venues, setVenues] = useState<TournamentVenue[]>([]);
  const [selectedVenueId, setSelectedVenueId] = useState("");
  const [selectedCourts, setSelectedCourts] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [isUnavailable, setIsUnavailable] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    rules: "",
    tournamentDate: "",
    startTime: "",
    endTime: "",
    pricePKR: "",
    refereeIncluded: false,
    drinksIncluded: false,
    equipmentIncluded: false,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        const [venueResult, packageResult] = await Promise.all([
          getOwnerTournamentVenues(),
          getOwnerTournamentPackage(packageId),
        ]);

        setVenues(venueResult.venues || []);

        const item = packageResult.tournamentPackage;

        if (item.status !== "AVAILABLE") {
          setIsUnavailable(true);
          return;
        }

        setSelectedVenueId(item.venueId);
        setSelectedCourts(item.courtIds || []);

        setFormData({
          title: item.title || "",
          description: item.description || "",
          rules: item.rules || "",
          tournamentDate: item.tournamentDate.slice(0, 10),
          startTime: item.startTime,
          endTime: item.endTime,
          pricePKR: String(item.pricePKR),
          refereeIncluded: item.refereeIncluded,
          drinksIncluded: item.drinksIncluded,
          equipmentIncluded: item.equipmentIncluded,
        });
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : "Failed to load tournament package."
        );
      } finally {
        setLoading(false);
      }
    };

    if (packageId) loadData();
  }, [packageId]);

  const selectedVenue = venues.find(
    (venue) => venue.id === selectedVenueId
  );

  const availableCourts = selectedVenue?.courts || [];

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value, type } = e.target;

    const checked =
      type === "checkbox" && "checked" in e.target
        ? e.target.checked
        : false;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleCourtSelection = (courtId: string) => {
    setSelectedCourts((prev) =>
      prev.includes(courtId)
        ? prev.filter((id) => id !== courtId)
        : [...prev, courtId]
    );
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setError("");

    if (!selectedVenueId) {
      setError("Please select a venue.");
      return;
    }

    if (selectedCourts.length === 0) {
      setError("Please select at least one court.");
      return;
    }

    if (!formData.tournamentDate) {
      setError("Please select a tournament date.");
      return;
    }

    if (Number(formData.pricePKR) <= 0) {
      setError("Please enter a valid tournament price.");
      return;
    }

    if (formData.endTime <= formData.startTime) {
      setError("End time must be later than start time.");
      return;
    }

    if (
      new Date(`${formData.tournamentDate}T00:00:00`) <
      new Date(new Date().toDateString())
    ) {
      setError("Tournament date cannot be in the past.");
      return;
    }

    const payload: CreateTournamentPayload = {
      venueId: selectedVenueId,
      title: formData.title.trim(),
      description: formData.description.trim(),
      rules: formData.rules.trim(),
      tournamentDate: formData.tournamentDate,
      startTime: formData.startTime,
      endTime: formData.endTime,
      courtIds: selectedCourts,
      pricePKR: Number(formData.pricePKR),
      refereeIncluded: formData.refereeIncluded,
      drinksIncluded: formData.drinksIncluded,
      equipmentIncluded: formData.equipmentIncluded,
    };

    try {
      setSubmitting(true);

      await updateTournamentPackage(packageId, payload);

      router.push("/tournaments");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to update tournament package."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RequireRole role="OWNER">
      <div className="page-narrow">
        <Link
          href="/owner/tournaments"
          className="btn-ghost -ml-4 mb-6"
        >
          ← Back to tournaments
        </Link>

        <div className="mb-6">
          <p className="eyebrow">Venue management</p>
          <h1 className="page-title mt-1">
            Edit tournament package
          </h1>
          <p className="mt-2 text-sm text-muted">
            Update your package details while it is available.
          </p>
        </div>

        {loading && (
          <div className="space-y-4" aria-busy="true">
            <div className="h-32 animate-pulse rounded-3xl bg-mist" />
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
          </div>
        )}

        {!loading && isUnavailable && (
          <div className="card p-6">
            <h2 className="text-lg font-bold text-ink">
              This package cannot be edited
            </h2>

            <p className="mt-2 text-sm text-muted">
              This tournament package is booked or cancelled.
              Its details can no longer be changed.
            </p>

            <Link
              href="/owner/tournaments"
              className="btn-accent mt-5 inline-flex"
            >
              Back to tournaments
            </Link>
          </div>
        )}

        {!loading && !isUnavailable && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Venue */}
            <section className="card space-y-4 p-6">
              <div>
                <p className="eyebrow">Step 1</p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  Select venue
                </h2>
              </div>

              <select
                value={selectedVenueId}
                onChange={(e) => {
                  setSelectedVenueId(e.target.value);
                  setSelectedCourts([]);
                }}
                required
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink"
              >
                <option value="">Select a venue</option>

                {venues.map((venue) => (
                  <option key={venue.id} value={venue.id}>
                    {venue.venueName}
                  </option>
                ))}
              </select>
            </section>

            {/* Tournament information */}
            <section className="card space-y-5 p-6">
              <div>
                <p className="eyebrow">Step 2</p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  Tournament information
                </h2>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Tournament title *
                </label>
                <input
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  maxLength={150}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={3}
                  value={formData.description}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Tournament rules *
                </label>
                <textarea
                  name="rules"
                  rows={4}
                  value={formData.rules}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                />
              </div>
            </section>

            {/* Schedule */}
            <section className="card space-y-5 p-6">
              <div>
                <p className="eyebrow">Step 3</p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  Tournament schedule
                </h2>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Tournament date *
                </label>
                <input
                  name="tournamentDate"
                  type="date"
                  min={new Date().toLocaleDateString("en-CA")}
                  value={formData.tournamentDate}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-ink">
                    Start time *
                  </label>
                  <input
                    name="startTime"
                    type="time"
                    value={formData.startTime}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-ink">
                    End time *
                  </label>
                  <input
                    name="endTime"
                    type="time"
                    value={formData.endTime}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Courts */}
            <section className="card space-y-4 p-6">
              <div>
                <p className="eyebrow">Step 4</p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  Select courts
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Select the courts reserved for this tournament.
                </p>
              </div>

              {!selectedVenueId ? (
                <p className="text-sm text-muted">
                  Select a venue first.
                </p>
              ) : availableCourts.length === 0 ? (
                <p className="text-sm text-muted">
                  No courts registered for this venue.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableCourts.map((court, index) => {
                    const isSelected = selectedCourts.includes(
                      court.id
                    );

                    return (
                      <label
                        key={court.id}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 ${
                          isSelected
                            ? "border-forest bg-mist"
                            : "border-line hover:border-forest"
                        }`}
                      >
                        <span className="text-sm font-medium text-ink">
                          {court.courtName || `Court ${index + 1}`}
                              {court.sport && (
                                <span className="ml-2 text-xs text-muted">
                                  {court.sport}
                                </span>
                              )}
                        </span>

                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() =>
                            handleCourtSelection(court.id)
                          }
                          className="h-4 w-4 accent-forest"
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-line pt-4">
                <span className="text-sm text-muted">
                  Selected courts
                </span>
                <span className="chip-active">
                  {selectedCourts.length} selected
                </span>
              </div>
            </section>

            {/* Price */}
            <section className="card space-y-4 p-6">
              <div>
                <p className="eyebrow">Step 5</p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  Package price
                </h2>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Total tournament price (PKR) *
                </label>
                <input
                  name="pricePKR"
                  type="number"
                  min="1"
                  step="1"
                  value={formData.pricePKR}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm"
                />
              </div>
            </section>

            {/* Facilities */}
            <section className="card space-y-4 p-6">
              <div>
                <p className="eyebrow">Step 6</p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  Included facilities
                </h2>
              </div>

              {[
                {
                  name: "refereeIncluded",
                  title: "Referee",
                  description:
                    "A referee will be available during the tournament.",
                },
                {
                  name: "drinksIncluded",
                  title: "Water / Energy drinks",
                  description:
                    "Drinks will be provided to participants.",
                },
                {
                  name: "equipmentIncluded",
                  title: "Sports equipment",
                  description:
                    "Rackets or other sports equipment will be provided.",
                },
              ].map((facility) => (
                <label
                  key={facility.name}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4"
                >
                  <input
                    type="checkbox"
                    name={facility.name}
                    checked={
                      formData[
                        facility.name as
                          | "refereeIncluded"
                          | "drinksIncluded"
                          | "equipmentIncluded"
                      ]
                    }
                    onChange={handleChange}
                    className="mt-1 h-4 w-4 accent-forest"
                  />

                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      {facility.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {facility.description}
                    </span>
                  </span>
                </label>
              ))}
            </section>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Saving changes..." : "Save changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </RequireRole>
  );
};

export default Page;