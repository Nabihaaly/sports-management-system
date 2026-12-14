
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  getAvailableTournamentPackages,
  TournamentPackageDetails,
} from "@/services/Tournaments";

export default function PlayerTournamentsPage() {
  const [packages, setPackages] = useState<TournamentPackageDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAvailableTournaments();
  }, []);

  const fetchAvailableTournaments = async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getAvailableTournamentPackages();

      setPackages(result.tournamentPackages || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading tournaments."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string) => {
    return new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString(
      "en-PK",
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);

    return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(
      "en-PK",
      {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-line border-t-forest rounded-full animate-spin mx-auto mb-4" />
          <p className="text-ink font-medium">
            Loading tournament packages...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream text-ink px-4 py-10 sm:px-8">
      <div className="max-w-7xl mx-auto">

        {/* Page Header */}
        <div className="mb-10">
          <p className="eyebrow mb-3">
            EXPLORE & COMPETE
          </p>

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h1 className="page-title">
                Tournament Packages
              </h1>

              <p className="text-ink/60 mt-3 max-w-2xl">
                Discover available tournaments, explore different venues,
                and find the perfect package for your next game.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start">
              <div className="chip">
                {packages.length} Available{" "}
                {packages.length === 1 ? "Tournament" : "Tournaments"}
              </div>

              <Link
                href="/player/tournaments/offers"
                className="btn-outline"
              >
                My tournament offers
              </Link>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-white border border-line rounded-2xl p-5 mb-8">
            <p className="text-red-600 font-medium">
              {error}
            </p>

            <button
              onClick={fetchAvailableTournaments}
              className="mt-3 text-forest font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!error && packages.length === 0 && (
          <div className="bg-white border border-line rounded-3xl p-10 sm:p-16 text-center">
            <div className="w-16 h-16 bg-mist/60 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <span className="text-3xl">🏆</span>
            </div>

            <h2 className="font-heading text-2xl font-bold text-ink">
              No tournaments available
            </h2>

            <p className="text-ink/60 mt-3 max-w-md mx-auto">
              There are no upcoming tournament packages right now.
              Please check again later.
            </p>
          </div>
        )}

        {/* Tournament Cards */}
        {packages.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {packages.map((item) => (
              <div
                key={item.id}
                className="card bg-white border border-line rounded-3xl overflow-hidden flex flex-col hover:shadow-lg transition-shadow duration-300"
              >
                {/* Card Header */}
                <div className="p-6 border-b border-line">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="eyebrow mb-2">
                        {item.venueName || "SPORTS VENUE"}
                      </p>

                      <h2 className="font-heading text-xl font-bold text-ink">
                        {item.title}
                      </h2>
                    </div>

                    <span className="chip chip-active shrink-0">
                      Available
                    </span>
                  </div>

                  <p className="text-sm text-ink/60 mt-4 leading-relaxed line-clamp-3">
                    {item.description || "No description provided."}
                  </p>
                </div>

                {/* Package Details */}
                <div className="p-6 flex-1">

                  <div className="space-y-5">

                    {/* Date */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-mist/60 flex items-center justify-center shrink-0">
                        <span>📅</span>
                      </div>

                      <div>
                        <p className="text-xs text-ink/50">
                          Tournament Date
                        </p>

                        <p className="text-sm font-semibold text-ink mt-1">
                          {formatDate(item.tournamentDate)}
                        </p>
                      </div>
                    </div>

                    {/* Time */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-mist/60 flex items-center justify-center shrink-0">
                        <span>🕒</span>
                      </div>

                      <div>
                        <p className="text-xs text-ink/50">
                          Tournament Timing
                        </p>

                        <p className="text-sm font-semibold text-ink mt-1">
                          {formatTime(item.startTime)} -{" "}
                          {formatTime(item.endTime)}
                        </p>
                      </div>
                    </div>

                    {/* Courts */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-mist/60 flex items-center justify-center shrink-0">
                        <span>🏟️</span>
                      </div>

                      <div>
                        <p className="text-xs text-ink/50">
                          Courts Included
                        </p>

                        <p className="text-sm font-semibold text-ink mt-1">
                          {item.courtCount}{" "}
                          {item.courtCount === 1 ? "Court" : "Courts"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="mt-7 p-4 rounded-2xl bg-cream border border-line">
                    <p className="text-xs text-ink/50 font-medium">
                      TOTAL PACKAGE PRICE
                    </p>

                    <p className="font-heading text-2xl font-bold text-forest mt-1">
                      PKR {Number(item.pricePKR).toLocaleString("en-PK")}
                    </p>
                  </div>

                  {/* Included Facilities */}
                  <div className="mt-6">
                    <p className="text-sm font-bold text-ink mb-3">
                      Package Includes
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {item.refereeIncluded && (
                        <span className="chip">
                          ✓ Referee
                        </span>
                      )}

                      {item.drinksIncluded && (
                        <span className="chip">
                          ✓ Drinks
                        </span>
                      )}

                      {item.equipmentIncluded && (
                        <span className="chip">
                          ✓ Equipment
                        </span>
                      )}

                      {!item.refereeIncluded &&
                        !item.drinksIncluded &&
                        !item.equipmentIncluded && (
                          <p className="text-xs text-ink/50">
                            No additional facilities included
                          </p>
                        )}
                    </div>
                  </div>
                </div>

                {/* Details Button */}
                <div className="p-6 pt-0">
                  <Link
                    href={`/player/tournaments/${item.id}`}
                    className="btn-accent w-full flex items-center justify-center gap-2"
                  >
                    Show Details
                    <span>→</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
