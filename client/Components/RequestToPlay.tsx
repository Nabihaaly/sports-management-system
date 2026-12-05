
"use client";

import { useState } from "react";
import { createMatchRequest } from "@/services/playerDashboard";

const RequestToPlay = () => {
  const [isOpen, setIsOpen] = useState(false);

  const [preferredSport, setPreferredSport] = useState("");
  const [date, setDate] = useState("");
  const [availableFrom, setAvailableFrom] = useState("");
  const [availableUntil, setAvailableUntil] = useState("");
  const [budget, setBudget] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Karachi",
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!preferredSport || !date || !availableFrom || !availableUntil || !budget) {
      setError("Please fill in all fields.");
      return;
    }

    const from = new Date(`${date}T${availableFrom}:00+05:00`);
    const until = new Date(`${date}T${availableUntil}:00+05:00`);

    if (from <= new Date()) {
      setError("Please select a future availability time.");
      return;
    }

    if (until <= from) {
      setError("Available until time must be later than available from time.");
      return;
    }

    if (Number(budget) < 0) {
      setError("Budget cannot be negative.");
      return;
    }

    try {
      setLoading(true);

      await createMatchRequest({
        preferredSport,
        availableFrom: from.toISOString(),
        availableUntil: until.toISOString(),
        budget: Number(budget),
      });

      setSuccess("Your request to play has been submitted!");

      setPreferredSport("");
      setDate("");
      setAvailableFrom("");
      setAvailableUntil("");
      setBudget("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to submit your request."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setError("");
          setSuccess("");
        }}
        className="btn-primary"
      >
        Request to play
      </button>

      {isOpen && (
        <div className="modal-backdrop z-[100]">
          <div className="modal">

            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Matchmaking</p>
                <h2 className="mt-2 font-heading text-3xl font-black uppercase leading-[0.95] tracking-tight text-ink">
                  Request to play
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Tell us when you&apos;re free and we&apos;ll match you with players.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close"
                className="btn-ghost h-8 w-8 shrink-0 px-0 text-lg"
              >
                &times;
              </button>
            </div>

            {success ? (
              <div>
                <p className="mb-5 rounded-2xl bg-success-soft p-3 text-sm font-medium text-success">
                  {success}
                </p>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="btn-primary w-full"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">

                <div>
                  <label htmlFor="rtp-sport" className="label">
                    Preferred sport
                  </label>

                  <select
                    id="rtp-sport"
                    value={preferredSport}
                    onChange={(e) => setPreferredSport(e.target.value)}
                    className="input"
                    required
                  >
                    <option value="">Select a sport</option>
                    <option value="CRICKET">Cricket</option>
                    <option value="FOOTBALL">Football</option>
                    <option value="BADMINTON">Badminton</option>
                    <option value="TENNIS">Tennis</option>
                    <option value="BASKETBALL">Basketball</option>
                    <option value="VOLLEYBALL">Volleyball</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="rtp-date" className="label">
                    Available date
                  </label>

                  <input
                    id="rtp-date"
                    type="date"
                    value={date}
                    min={today}
                    onChange={(e) => setDate(e.target.value)}
                    className="input"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rtp-from" className="label">
                      Available from
                    </label>

                    <input
                      id="rtp-from"
                      type="time"
                      value={availableFrom}
                      onChange={(e) => setAvailableFrom(e.target.value)}
                      className="input"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="rtp-until" className="label">
                      Available until
                    </label>

                    <input
                      id="rtp-until"
                      type="time"
                      value={availableUntil}
                      onChange={(e) => setAvailableUntil(e.target.value)}
                      className="input"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rtp-budget" className="label">
                    Budget (PKR)
                  </label>

                  <input
                    id="rtp-budget"
                    type="number"
                    min="0"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="Enter your budget"
                    className="input"
                    required
                  />
                </div>

                {error && (
                  <p className="rounded-2xl bg-danger-soft p-3 text-sm text-danger">{error}</p>
                )}

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="btn-ghost"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-accent"
                  >
                    {loading ? "Submitting..." : "Submit request"}
                  </button>
                </div>

              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default RequestToPlay;
