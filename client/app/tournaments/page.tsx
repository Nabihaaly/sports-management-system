"use client";

import RequireRole from "@/Components/RequireRole";
import {
  getOwnerTournamentPackages,
  TournamentPackageDetails,
} from "@/services/Tournaments";
import Link from "next/link";
import { useEffect, useState } from "react";
import { todayISO } from "@/lib/dates";

const Page = () => {
  const [packages, setPackages] = useState<
    TournamentPackageDetails[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPackages = async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getOwnerTournamentPackages();

      setPackages(result.tournamentPackages || []);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to load tournament packages."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPackages();
  }, []);

  const totalPendingOffers = packages.reduce(
    (sum, item) => sum + (item.pendingOfferCount ?? 0),
    0
  );

  return (
    <RequireRole role="OWNER">
      <div className="page space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Venue management</p>

            <h1 className="page-title mt-1">
              My tournaments
            </h1>

            <p className="mt-2 text-sm text-muted">
              View and manage your tournament packages.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/venueDashboard"
              className="btn-ghost"
            >
              ← Dashboard
            </Link>

            <Link
              href="/tournaments/offers"
              className="btn-outline"
            >
              Counter-offers
              {totalPendingOffers > 0 && (
                <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-lime px-1 text-[11px] font-bold text-coal">
                  {totalPendingOffers}
                </span>
              )}
            </Link>

            <Link
              href="/tournaments/add"
              className="btn-accent"
            >
              + Add tournament package
            </Link>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-busy="true"
          >
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
            <div className="h-64 animate-pulse rounded-3xl bg-mist" />
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
            {error}

            <button
              type="button"
              onClick={loadPackages}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && packages.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
              No tournaments yet
            </h2>

            <p className="mt-2 text-sm text-muted">
              Create your first tournament package to make it available
              to players.
            </p>

            <Link
              href="/tournaments"
              className="btn-accent mt-5 inline-flex"
            >
              + Add tournament package
            </Link>
          </div>
        )}

        {/* Tournament packages */}
        {!loading && !error && packages.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((item) => {
              // Past AVAILABLE packages are hidden from players.
              const isPast =
                item.status === "AVAILABLE" &&
                item.tournamentDate.slice(0, 10) < todayISO();

              return (
              <section
                key={item.id}
                className="card flex flex-col gap-4 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">
                      {item.venueName || "Your venue"}
                    </p>

                    <h2 className="mt-1 text-xl font-bold text-ink">
                      {item.title}
                    </h2>
                  </div>

                  <span
                    className={
                      isPast
                        ? "badge-danger"
                        : item.status === "AVAILABLE"
                        ? "badge-success"
                        : item.status === "BOOKED" ||
                            item.status === "LOCKED"
                          ? "badge-warning"
                          : "badge-danger"
                    }
                  >
                    {isPast
                      ? "PAST"
                      : item.status === "LOCKED"
                        ? "AWAITING PAYMENT"
                        : item.status}
                  </span>
                </div>

                {isPast && (
                  <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">
                    Past date: players can no longer see this package or
                    send offers. Edit the date to list it again.
                  </p>
                )}


                {item.description && (
                  <p className="line-clamp-3 text-sm text-muted">
                    {item.description}
                  </p>
                )}

                <div className="space-y-2 border-t border-line pt-4 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">Date</span>
                    <span className="font-medium text-ink">
                      {new Date(
                        `${item.tournamentDate}T00:00:00`
                      ).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-muted">Time</span>
                    <span className="font-medium text-ink">
                      {item.startTime} - {item.endTime}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-muted">Courts</span>
                    <span className="font-medium text-ink">
                      {item.courtCount}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-muted">Total price</span>
                    <span className="font-semibold text-ink">
                      PKR {item.pricePKR.toLocaleString()}
                    </span>
                  </div>
                </div>

                {(item.pendingOfferCount ?? 0) > 0 && (
                  <Link
                    href="/tournaments/offers"
                    className="rounded-xl bg-mist px-3 py-2 text-sm font-semibold text-coal transition hover:bg-lime"
                  >
                    {item.pendingOfferCount} pending counter-offer
                    {item.pendingOfferCount === 1 ? "" : "s"} →
                  </Link>
                )}

                <div className="mt-auto border-t border-line pt-4">
                  {item.status === "AVAILABLE" ? (
                    <Link
                      href={`/tournaments/${item.id}/edit`}
                      className="btn-outline block w-full text-center"
                    >
                      Edit package
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full cursor-not-allowed rounded-xl border border-line px-4 py-3 text-sm font-semibold text-muted opacity-60"
                    >
                      {item.status === "BOOKED"
                        ? "Package already booked"
                        : item.status === "LOCKED"
                          ? "Waiting for player payment"
                          : "Package cancelled"}
                    </button>
                  )}
                </div>
              </section>
              );
            })}
          </div>
        )}
      </div>
    </RequireRole>
  );
};

export default Page;