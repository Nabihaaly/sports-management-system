"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  VideoTrack,
  useChat,
  useConnectionState,
  useMediaDeviceSelect,
  useTrackToggle,
  useParticipants,
  useTracks,
} from "@livekit/components-react";
import type { TrackReference } from "@livekit/components-react";
import { ConnectionState, Track } from "livekit-client";

type Props = {
  url: string;
  token: string;
  isHost: boolean;
  hostUserId: string;
  title: string;
  ending?: boolean;            // the "End stream" request is running: freeze End / Try again
  onEnd?: () => void;          // host pressed "End stream"
  onDisconnected?: () => void; // the room closed (host ended it, or the network dropped)
};

// One stream = one LiveKit room. The host publishes camera + mic;
// everyone else only watches and can chat.
const LiveRoom = ({ url, token, isHost, hostUserId, title, ending = false, onEnd, onDisconnected }: Props) => {
  // Why the video server refused us (wrong keys, no network…). Without this the
  // page would just say "Connecting…" forever.
  const [failed, setFailed] = useState("");

  if (failed) {
    return (
      <div className="card max-w-xl space-y-3">
        <p className="eyebrow text-danger">Not connected</p>
        <p className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
          Could not connect to the live server
        </p>
        <p className="text-sm text-muted">{failed}</p>
        {isHost && (
          <p className="text-sm text-muted">
            If this says &quot;invalid token&quot;, the LiveKit key or secret on the server is wrong.
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => setFailed("")} disabled={ending} className="btn-primary">
            Try again
          </button>
          {isHost && onEnd && (
            <button type="button" onClick={onEnd} disabled={ending} className="btn-danger">
              {ending ? "Ending…" : "End stream"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={url}
      token={token}
      connect
      video={isHost}
      audio={isHost}
      onDisconnected={onDisconnected}
      onError={(e) => setFailed(e.message || "Unknown connection error")}
      onMediaDeviceFailure={() => toast.error("Allow camera and microphone access to go live")}
    >
      <Inner isHost={isHost} hostUserId={hostUserId} title={title} ending={ending} onEnd={onEnd} />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
};

const pictureOf = (metadata?: string) => {
  try {
    return (JSON.parse(metadata || "{}") as { picture?: string | null }).picture ?? null;
  } catch {
    return null;
  }
};

const Inner = ({ isHost, hostUserId, title, ending = false, onEnd }: Omit<Props, "url" | "token" | "onDisconnected">) => {
  const state = useConnectionState();
  const participants = useParticipants();
  const viewers = participants.filter((p) => p.identity !== hostUserId);
  const hostPresent = participants.some((p) => p.identity === hostUserId);

  // The host's screen share (if any) or camera
  const tracks = useTracks([Track.Source.ScreenShare, Track.Source.Camera], { onlySubscribed: false });
  const main = tracks.find(
    (t): t is TrackReference => !!t.publication && t.participant.identity === hostUserId,
  );

  // Flip between cameras (front / back on a phone)
  const cameras = useMediaDeviceSelect({ kind: "videoinput" });
  const flip = async () => {
    const list = cameras.devices;
    if (list.length < 2) return;
    const i = list.findIndex((d) => d.deviceId === cameras.activeDeviceId);
    try {
      await cameras.setActiveMediaDevice(list[(i + 1) % list.length].deviceId);
    } catch {
      toast.error("Could not switch camera");
    }
  };

  const connected = state === ConnectionState.Connected;

  // Icon controls: camera / mic on-off (host), fullscreen (everyone)
  const cam = useTrackToggle({ source: Track.Source.Camera });
  const mic = useTrackToggle({ source: Track.Source.Microphone });
  const videoBoxRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await videoBoxRef.current?.requestFullscreen();
      }
    } catch {
      toast.error("Fullscreen is not available here");
    }
  };

  // Round icon button (video ke neeche wali control bar ke liye)
  const iconBtn =
    "inline-flex h-11 w-11 items-center justify-center rounded-full border transition disabled:opacity-50";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
      {/* ---------- Video ---------- */}
      <div className="min-w-0 space-y-3">
        <div ref={videoBoxRef} className="relative aspect-video w-full overflow-hidden rounded-3xl bg-forest">
          {main ? (
            <VideoTrack trackRef={main} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-white/75">
              <span className="h-10 w-10 animate-pulse rounded-full bg-lime/30" />
              <p className="text-sm">
                {!connected
                  ? "Connecting…"
                  : isHost
                    ? "Starting your camera…"
                    : hostPresent
                      ? "The host's camera is off"
                      : "Waiting for the host to come back…"}
              </p>
            </div>
          )}

          <div className="absolute left-4 top-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-danger px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sand" /> Live
            </span>
            <span className="rounded-pill bg-coal/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
              {viewers.length} watching
            </span>
          </div>
          <p className="absolute bottom-4 left-4 right-4 truncate font-heading text-xl font-black uppercase text-white drop-shadow">
            {title}
          </p>

          {!isHost && (
            <StartAudio
              label="Tap for sound"
              className="absolute bottom-4 right-4 rounded-pill bg-lime px-3 py-1.5 text-xs font-semibold text-coal"
            />
          )}

          {/* Fullscreen (everyone) */}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-coal/60 text-white backdrop-blur transition hover:bg-coal/80"
          >
            {isFullscreen ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
              </svg>
            )}
          </button>
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Mic on/off */}
            <button
              {...mic.buttonProps}
              aria-label={mic.enabled ? "Turn mic off" : "Turn mic on"}
              title={mic.enabled ? "Mic off" : "Mic on"}
              className={`${iconBtn} ${mic.enabled ? "border-line bg-sand text-ink hover:border-ink" : "border-danger bg-danger text-white"}`}
            >
              {mic.enabled ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M4 4l16 16" />
                </svg>
              )}
            </button>

            {/* Camera on/off */}
            <button
              {...cam.buttonProps}
              aria-label={cam.enabled ? "Turn camera off" : "Turn camera on"}
              title={cam.enabled ? "Camera off" : "Camera on"}
              className={`${iconBtn} ${cam.enabled ? "border-line bg-sand text-ink hover:border-ink" : "border-danger bg-danger text-white"}`}
            >
              {cam.enabled ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="6" width="13" height="12" rx="3" />
                  <path d="M15 10l7-4v12l-7-4" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="6" width="13" height="12" rx="3" />
                  <path d="M15 10l7-4v12l-7-4M3 3l18 18" />
                </svg>
              )}
            </button>

            {/* Flip camera */}
            {cameras.devices.length > 1 && (
              <button
                type="button"
                onClick={flip}
                aria-label="Flip camera"
                title="Flip camera"
                className={`${iconBtn} border-line bg-sand text-ink hover:border-ink`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 5H7.5A4.5 4.5 0 0 0 3 9.5V11M13 19h3.5a4.5 4.5 0 0 0 4.5-4.5V13" />
                  <path d="M11 2l3 3-3 3M13 22l-3-3 3-3" />
                  <circle cx="12" cy="12" r="2.5" />
                </svg>
              </button>
            )}

            <button type="button" onClick={onEnd} disabled={ending} className="btn-danger ml-auto">
              {ending ? "Ending…" : "End stream"}
            </button>
          </div>
        )}
      </div>

      {/* ---------- Watching + chat ---------- */}
      <div className="space-y-4">
        <section className="card">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Watching now</p>
            <span className="chip">{viewers.length}</span>
          </div>
          {viewers.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              {isHost ? "Nobody yet. Friends are told when you go live." : "You are the first one here."}
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {viewers.map((p) => {
                const picture = pictureOf(p.metadata);
                const name = p.name || "Player";
                return (
                  <li key={p.identity} className="flex items-center gap-2 rounded-pill bg-mist/70 py-1 pl-1 pr-3">
                    {picture ? (
                      <img src={picture} alt="" className="h-6 w-6 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest text-[11px] font-bold uppercase text-lime">
                        {name.charAt(0)}
                      </span>
                    )}
                    <span className="text-xs font-medium text-ink">{name}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <ChatPanel hostUserId={hostUserId} disabled={!connected} />
      </div>
    </div>
  );
};

const ChatPanel = ({ hostUserId, disabled }: { hostUserId: string; disabled: boolean }) => {
  const { chatMessages, send, isSending } = useChat();
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // keep the newest message in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [chatMessages.length]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = text.trim();
    if (!message) return;
    try {
      await send(message);
      setText("");
    } catch {
      toast.error("Message not sent");
    }
  };

  return (
    <section className="card flex flex-col">
      <p className="eyebrow">Chat</p>

      <div className="mt-3 h-64 space-y-2 overflow-y-auto pr-1" aria-live="polite">
        {chatMessages.length === 0 ? (
          <p className="text-sm text-muted">Say something to get the chat going.</p>
        ) : (
          chatMessages.map((m) => (
            <p key={m.id} className="text-sm text-ink">
              <span className="font-semibold">
                {m.from?.name || "Player"}
                {m.from?.identity === hostUserId && (
                  <span className="ml-1 rounded-pill bg-lime px-1.5 py-0.5 text-[10px] font-bold uppercase text-coal">
                    Host
                  </span>
                )}
              </span>{" "}
              <span className="break-words text-ink/85">{m.message}</span>
            </p>
          ))
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="mt-3 flex gap-2">
        <label htmlFor="live-chat" className="sr-only">Message</label>
        <input
          id="live-chat"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          placeholder="Write a message"
          autoComplete="off"
          disabled={disabled}
          className="input py-2.5"
        />
        <button type="submit" disabled={disabled || isSending || !text.trim()} className="btn-primary shrink-0 px-4">
          Send
        </button>
      </form>
    </section>
  );
};

export default LiveRoom;
