"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getAcceptedFriends } from "@/services/playerDashboard";

type Friend = {
  userId: string;
  name: string;
  displayName: string;
  profilePicture: string | null;
  city: string | null;
};

// Accepted friends (GET /friends/accepted) — Profile page pe dikhta hai.
// Split booking mein yehi log invite kiye ja sakte hain.
const FriendsList = () => {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getAcceptedFriends()
      .then((data: { friends?: Friend[] }) => setFriends(data.friends ?? []))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Failed to load friends"),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="eyebrow">Friends</h3>
        {!loading && !error && (
          <span className="chip">{friends.length}</span>
        )}
      </div>

      {loading ? (
        <div className="mt-3 flex gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 w-12 animate-pulse rounded-full bg-mist" />
          ))}
        </div>
      ) : error ? (
        <p className="mt-3 rounded-2xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
      ) : friends.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          No friends yet — search a player from your{" "}
          <Link href="/dashboard" className="font-semibold text-ink underline">
            dashboard
          </Link>{" "}
          and send a request. Friends can split court bookings with you.
        </p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {friends.map((f) => (
            <li
              key={f.userId}
              className="flex items-center gap-3 rounded-2xl bg-mist/60 p-3"
            >
              {f.profilePicture ? (
                <img
                  src={f.profilePicture}
                  alt={f.displayName}
                  className="h-10 w-10 rounded-full object-cover ring-2 ring-lime"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest font-heading font-black uppercase text-lime ring-2 ring-lime">
                  {f.displayName.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{f.displayName}</p>
                <p className="truncate text-xs text-muted">{f.city || f.name}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default FriendsList;
