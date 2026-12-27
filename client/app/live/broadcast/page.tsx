"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import RequireRole from "@/Components/RequireRole";
import LiveRoom from "@/Components/LiveRoom";
import {
  endStream,
  getMyStream,
  getStreamToken,
  LiveStream,
  LiveVisibility,
  startStream,
} from "@/services/live";

type Session = { stream: LiveStream; token: string; url: string };

const VISIBILITY: { value: LiveVisibility; title: string; text: string }[] = [
  { value: "FRIENDS", title: "Friends only", text: "Only players you are friends with can watch." },
  { value: "PUBLIC", title: "Public", text: "Every player on Khiladi No.1 can watch." },
];

const Broadcast = () => {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [visibility, setVisibility] = useState<LiveVisibility>("FRIENDS");
  const [checking, setChecking] = useState(true); // looking for a stream to resume
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [live, setLive] = useState<Session | null>(null);

  // Came back after a refresh while still live → rejoin as the host
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { stream } = await getMyStream();
        if (stream) {
          const conn = await getStreamToken(stream.id);
          if (!cancelled) setLive({ stream, token: conn.token, url: conn.url });
        }
      } catch {
        /* start fresh */
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return void toast.error("Give your stream a title (3 letters or more)");
    setStarting(true);
    try {
      setLive(await startStream({ title: title.trim(), visibility }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start the stream");
    } finally {
      setStarting(false);
    }
  };

  const handleEnd = async () => {
    if (!live || ending) return;
    setEnding(true);
    try {
      await endStream(live.stream.id);
      toast.success("Stream ended");
      router.push("/live");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not end the stream");
      setEnding(false);
    }
  };

  const copyLink = async () => {
    if (!live) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/live/${live.stream.id}`);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  if (checking) {
    return (
      <div className="page">
        <div className="aspect-video max-w-3xl animate-pulse rounded-3xl bg-mist" />
      </div>
    );
  }

  // ---------- Live: the studio ----------
  if (live) {
    return (
      <div className="page space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <p className="eyebrow">You are live</p>
            <h1 className="page-title truncate">{live.stream.title}</h1>
            <p className="text-sm text-muted">
              {live.stream.visibility === "PUBLIC"
                ? "Public — every player can watch."
                : "Friends only — your friends have been told you are live."}
            </p>
          </div>
          <button type="button" onClick={copyLink} className="btn-outline">
            Copy share link
          </button>
        </div>

        <LiveRoom
          url={live.url}
          token={live.token}
          isHost
          hostUserId={live.stream.hostUserId}
          title={live.stream.title}
          ending={ending}
          onEnd={handleEnd}
        />
      </div>
    );
  }

  // ---------- Setup ----------
  return (
    <div className="page-narrow space-y-8">
      <div className="space-y-2">
        <p className="eyebrow">Go live</p>
        <h1 className="page-title">Broadcast your match</h1>
        <p className="text-sm text-muted">
          Your camera and microphone go live when you press Start. You can end the stream any time.
        </p>
      </div>

      <form onSubmit={handleStart} className="card space-y-6 p-6">
        <div>
          <label htmlFor="live-title" className="label">Title</label>
          <input
            id="live-title"
            className="input"
            placeholder="Friday night padel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            required
          />
        </div>

        <fieldset>
          <legend className="label">Who can watch</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {VISIBILITY.map((v) => {
              const active = visibility === v.value;
              return (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => setVisibility(v.value)}
                  aria-pressed={active}
                  className={`rounded-2xl border px-4 py-3 text-left transition ${
                    active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                  }`}
                >
                  <span className="block text-sm font-semibold">{v.title}</span>
                  <span className={`block text-xs ${active ? "text-white/70" : "text-muted"}`}>{v.text}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <p className="rounded-2xl bg-mist/60 p-4 text-sm text-muted">
          Your browser will ask to use the camera and microphone. For the best angle, open this page on
          your phone and prop it up beside the court.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => router.push("/live")} disabled={starting} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={starting} className="btn-accent">
            <span className="h-2 w-2 rounded-full bg-danger" />
            {starting ? "Starting…" : "Start broadcast"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default function Page() {
  return (
    <RequireRole role="PLAYER">
      <Broadcast />
    </RequireRole>
  );
}
