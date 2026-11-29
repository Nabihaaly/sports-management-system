"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import RequireRole from "@/Components/RequireRole";
import LiveRoom from "@/Components/LiveRoom";
import {
  endStream,
  getStream,
  getStreamToken,
  hostName,
  LiveConnection,
  LiveStream,
} from "@/services/live";

const Watch = () => {
  const router = useRouter();
  const { streamId } = useParams<{ streamId: string }>();

  const [stream, setStream] = useState<LiveStream | null>(null);
  const [conn, setConn] = useState<LiveConnection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    if (!streamId) return;
    let cancelled = false;
    (async () => {
      try {
        const s = await getStream(streamId);
        if (cancelled) return;
        setStream(s);
        if (s.status !== "LIVE") {
          setEnded(true);
          return;
        }
        const c = await getStreamToken(streamId);
        if (!cancelled) setConn(c);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not open this stream");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [streamId]);

  const handleEnd = async () => {
    if (!stream) return;
    try {
      await endStream(stream.id);
      toast.success("Stream ended");
      router.push("/live");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not end the stream");
    }
  };

  const name = stream ? hostName(stream) : "";
  const photo = stream?.host.playerProfile?.profilePicture;

  return (
    <div className="page space-y-6">
      <Link href="/live" className="btn-ghost -ml-4">← All streams</Link>

      {loading && <div className="aspect-video max-w-3xl animate-pulse rounded-3xl bg-mist" />}

      {/* Not a friend, or the link is wrong */}
      {error && (
        <div className="card max-w-xl">
          <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
            You can&apos;t watch this stream
          </p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <Link href="/live" className="btn-primary mt-5">See who&apos;s live</Link>
        </div>
      )}

      {stream && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">Live</p>
            <span className="chip">{stream.visibility === "PUBLIC" ? "Public" : "Friends only"}</span>
          </div>
          <h1 className="page-title">{stream.title}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {photo ? (
              <img src={photo} alt="" className="h-7 w-7 rounded-full object-cover ring-2 ring-lime" />
            ) : (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-forest text-xs font-bold uppercase text-lime ring-2 ring-lime">
                {name.charAt(0)}
              </span>
            )}
            {stream.host.playerProfile ? (
              <Link href={`/players/${stream.host.playerProfile.id}`} className="font-medium text-ink hover:underline">
                {name}
              </Link>
            ) : (
              <span>{name}</span>
            )}
            {stream.host.playerProfile?.city && <span>· {stream.host.playerProfile.city}</span>}
          </div>
        </div>
      )}

      {ended && (
        <div className="card-dark max-w-xl text-center">
          <p className="eyebrow text-lime">Stream over</p>
          <p className="mt-2 font-heading text-3xl font-black uppercase">This stream has ended</p>
          <Link href="/live" className="btn-accent mt-5">See who&apos;s live</Link>
        </div>
      )}

      {!ended && stream && conn && (
        <LiveRoom
          url={conn.url}
          token={conn.token}
          isHost={conn.isHost}
          hostUserId={stream.hostUserId}
          title={stream.title}
          onEnd={handleEnd}
          onDisconnected={() => setEnded(true)}
        />
      )}
    </div>
  );
};

export default function Page() {
  return (
    <RequireRole role="PLAYER">
      <Watch />
    </RequireRole>
  );
}
