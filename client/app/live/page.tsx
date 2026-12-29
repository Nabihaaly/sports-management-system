"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RequireRole from "@/Components/RequireRole";
import {
  getMyStream,
  getWatchableStreams,
  hostName,
  liveSince,
  LiveStream,
} from "@/services/live";

const StreamCard = ({ s }: { s: LiveStream }) => {
  const photo = s.host.playerProfile?.profilePicture;
  const name = hostName(s);
  return (
    <Link
      href={`/live/${s.id}`}
      className="group relative flex aspect-video flex-col justify-end overflow-hidden rounded-3xl bg-forest p-5 text-white transition hover:-translate-y-0.5"
    >
      {photo && (
        <img
          src={photo}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-40 blur-sm transition duration-500 group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-coal/80 via-coal/20 to-transparent" />
      <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-pill bg-danger px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sand" /> Live
      </span>
      <span className="absolute right-4 top-4 rounded-pill bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
        {liveSince(s.startedAt)}
      </span>
      <div className="relative flex items-end gap-3">
        {photo ? (
          <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-lime" />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 font-heading text-lg font-black uppercase ring-2 ring-lime">
            {name.charAt(0)}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="line-clamp-2 font-heading text-xl font-black uppercase leading-tight">{s.title}</h3>
          <p className="mt-0.5 truncate text-xs text-white/75">
            {name}
            {s.host.playerProfile?.city ? ` · ${s.host.playerProfile.city}` : ""}
          </p>
        </div>
      </div>
    </Link>
  );
};

const LiveList = () => {
  const [streams, setStreams] = useState<LiveStream[]>([]);
  const [mine, setMine] = useState<LiveStream | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [list, me] = await Promise.all([getWatchableStreams(), getMyStream()]);
        if (cancelled) return;
        setStreams(list);
        setMine(me.stream);
        setError("");
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load streams");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const timer = setInterval(load, 20000); // new streams show up without a refresh
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const friends = streams.filter((s) => s.isFriend);
  const others = streams.filter((s) => !s.isFriend);

  return (
    <div className="page space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="eyebrow">Go live</p>
          <h1 className="page-title">Live now</h1>
          <p className="text-sm text-muted">Watch your friends play, or share your own game.</p>
        </div>
        <Link href="/live/broadcast" className="btn-accent">
          <span className="h-2 w-2 rounded-full bg-danger" />
          {mine ? "Back to your stream" : "Go Live"}
        </Link>
      </div>

      {error && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-video animate-pulse rounded-3xl bg-mist" />
          ))}
        </div>
      ) : streams.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line p-12 text-center">
          <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
            Nobody is live right now
          </p>
          <p className="mt-2 text-sm text-muted">
            When a friend goes live you will see them here. Or start your own stream.
          </p>
        </div>
      ) : (
        <>
          <section>
            <div className="mb-4 flex items-center gap-2">
              <h2 className="section-title">Friends</h2>
              <span className="chip">{friends.length}</span>
            </div>
            {friends.length === 0 ? (
              <p className="text-sm text-muted">None of your friends are live right now.</p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {friends.map((s) => (
                  <StreamCard key={s.id} s={s} />
                ))}
              </div>
            )}
          </section>

          {others.length > 0 && (
            <section>
              <div className="mb-4 flex items-center gap-2">
                <h2 className="section-title">Public streams</h2>
                <span className="chip">{others.length}</span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((s) => (
                  <StreamCard key={s.id} s={s} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default function Page() {
  return (
    <RequireRole role="PLAYER">
      <LiveList />
    </RequireRole>
  );
}
