
"use client";

import RequireRole from "@/Components/RequireRole";
import {
  createTournamentPackage,
  getOwnerTournamentVenues,
  TournamentVenue,
  CreateTournamentPayload,
} from "@/services/Tournaments";
import Link from "next/link";
import { useEffect, useState } from "react";

const Page = () => {
  const [venues, setVenues] = useState<TournamentVenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [selectedVenueId, setSelectedVenueId] = useState("");

  const [selectedCourts, setSelectedCourts] = useState<string[]>([]);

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
    getOwnerTournamentVenues()
      .then((result) => {
        setVenues(result.venues || []);

        if (result.venues?.length === 1) {
          setSelectedVenueId(result.venues[0].id);
        }
      })
      .catch((e) => {
        setError(
          e instanceof Error
            ? e.message
            : "Failed to load your venues."
        );
      })
      .finally(() => setLoading(false));
  }, []);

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

  const handleVenueChange = (venueId: string) => {
    setSelectedVenueId(venueId);
    setSelectedCourts([]);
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
    setSuccessMessage("");

    if (!selectedVenueId) {
      setError("Please select a venue.");
      return;
    }

    if (selectedCourts.length === 0) {
      setError("Please select at least one court.");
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

    if (new Date(`${formData.tournamentDate}T00:00:00`) <
        new Date(new Date().toDateString())) {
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

      const result = await createTournamentPackage(payload);

      setSuccessMessage(
        result.message || "Tournament package created successfully."
      );

      setFormData({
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

      setSelectedCourts([]);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to create tournament package."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RequireRole role="OWNER">
      <div className="page-narrow">
        <Link
          href="/tournaments"
          className="btn-ghost -ml-4 mb-6"
        >
          ← Back to Tournaments
        </Link>

        <div className="mb-6">
          <p className="eyebrow">Venue management</p>
          <h1 className="page-title mt-1">
            Create tournament package
          </h1>
          <p className="mt-2 text-sm text-muted">
            Reserve selected courts for a tournament and publish
            your package.
          </p>
        </div>

        {loading && (
          <div className="space-y-4" aria-busy="true">
            <div className="h-32 animate-pulse rounded-3xl bg-mist" />
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
          </div>
        )}

        {!loading && (
          <>
            {venues.length === 0 && !error && (
              <div className="card p-6">
                <h2 className="font-semibold text-ink">
                  No registered venues found
                </h2>
                <p className="mt-2 text-sm text-muted">
                  You need an approved venue with courts before
                  creating a tournament package.
                </p>
              </div>
            )}

            {venues.length > 0 && (
              <form
                onSubmit={handleSubmit}
                className="space-y-5"
              >
                {/* Venue */}
                <section className="card space-y-4 p-6">
                  <div>
                    <p className="eyebrow">Step 1</p>
                    <h2 className="mt-1 text-xl font-bold text-ink">
                      Select venue
                    </h2>
                  </div>

                  <div>
                    <label
                      htmlFor="venueId"
                      className="mb-2 block text-sm font-medium text-ink"
                    >
                      Your venue *
                    </label>

                    <select
                      id="venueId"
                      value={selectedVenueId}
                      onChange={(e) =>
                        handleVenueChange(e.target.value)
                      }
                      required
                      className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none focus:border-forest"
                    >
                      <option value="">
                        Select a venue
                      </option>

                      {venues.map((venue) => (
                        <option
                          key={venue.id}
                          value={venue.id}
                        >
                         {venue.venueName}
                        </option>
                      ))}
                    </select>
                  </div>
                </section>

                {/* Basic information */}
                <section className="card space-y-5 p-6">
                  <div>
                    <p className="eyebrow">Step 2</p>
                    <h2 className="mt-1 text-xl font-bold text-ink">
                      Tournament information
                    </h2>
                  </div>

                  <div>
                    <label
                      htmlFor="title"
                      className="mb-2 block text-sm font-medium text-ink"
                    >
                      Tournament title *
                    </label>
                    <input
                      id="title"
                      name="title"
                      value={formData.title}
                      onChange={handleChange}
                      required
                      maxLength={150}
                      placeholder="Weekend Padel Championship"
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="description"
                      className="mb-2 block text-sm font-medium text-ink"
                    >
                      Description
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={3}
                      value={formData.description}
                      onChange={handleChange}
                      placeholder="Describe your tournament..."
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="rules"
                      className="mb-2 block text-sm font-medium text-ink"
                    >
                      Tournament rules *
                    </label>
                    <textarea
                      id="rules"
                      name="rules"
                      rows={4}
                      value={formData.rules}
                      onChange={handleChange}
                      required
                      placeholder="Enter tournament rules and requirements..."
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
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
                    <label
                      htmlFor="tournamentDate"
                      className="mb-2 block text-sm font-medium text-ink"
                    >
                      Tournament date *
                    </label>
                    <input
                      id="tournamentDate"
                      name="tournamentDate"
                      type="date"
                      min={new Date().toLocaleDateString("en-CA")}
                      value={formData.tournamentDate}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="startTime"
                        className="mb-2 block text-sm font-medium text-ink"
                      >
                        Start time *
                      </label>
                      <input
                        id="startTime"
                        name="startTime"
                        type="time"
                        value={formData.startTime}
                        onChange={handleChange}
                        required
                        className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="endTime"
                        className="mb-2 block text-sm font-medium text-ink"
                      >
                        End time *
                      </label>
                      <input
                        id="endTime"
                        name="endTime"
                        type="time"
                        value={formData.endTime}
                        onChange={handleChange}
                        required
                        className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
                      />
                    </div>
                  </div>
                </section>

                {/* Court selection */}
                <section className="card space-y-4 p-6">
                  <div>
                    <p className="eyebrow">Step 4</p>
                    <h2 className="mt-1 text-xl font-bold text-ink">
                      Select courts
                    </h2>
                    <p className="mt-2 text-sm text-muted">
                      Choose the exact courts that will be reserved
                      for this tournament.
                    </p>
                  </div>

                  {!selectedVenueId ? (
                    <p className="text-sm text-muted">
                      Select a venue first.
                    </p>
                  ) : availableCourts.length === 0 ? (
                    <p className="text-sm text-muted">
                      No courts are registered for this venue.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {availableCourts.map((court, index) => {
                        const isSelected =
                          selectedCourts.includes(court.id);

                        return (
                          <label
                            key={court.id}
                            className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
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
                    <label
                      htmlFor="pricePKR"
                      className="mb-2 block text-sm font-medium text-ink"
                    >
                      Total tournament price (PKR) *
                    </label>
                    <input
                      id="pricePKR"
                      name="pricePKR"
                      type="number"
                      min="1"
                      step="1"
                      value={formData.pricePKR}
                      onChange={handleChange}
                      required
                      placeholder="15000"
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-forest"
                    />
                    <p className="mt-2 text-xs text-muted">
                      Enter the total package price for all selected
                      courts and the tournament duration.
                    </p>
                  </div>
                </section>

                {/* Facilities */}
                <section className="card space-y-4 p-6">
                  <div>
                    <p className="eyebrow">Step 6</p>
                    <h2 className="mt-1 text-xl font-bold text-ink">
                      Included facilities
                    </h2>
                    <p className="mt-2 text-sm text-muted">
                      Select the facilities included in your package.
                    </p>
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

                {/* Messages */}
                {error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                  </p>
                )}

                {successMessage && (
                  <p className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                    {successMessage}
                  </p>
                )}

                {/* Submit */}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting
                      ? "Creating package..."
                      : "Create tournament package"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </RequireRole>
  );
};

export default Page;
