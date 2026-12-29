"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  TrackToggle,
  VideoTrack,
  useChat,
  useConnectionState,
  useMediaDeviceSelect,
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

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
      {/* ---------- Video ---------- */}
      <div className="min-w-0 space-y-3">
        <div className="relative aspect-video w-full overflow-hidden rounded-3xl bg-forest">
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
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-2">
            <TrackToggle source={Track.Source.Camera} showIcon={false} className="btn-outline">
              Camera
            </TrackToggle>
            <TrackToggle source={Track.Source.Microphone} showIcon={false} className="btn-outline">
              Mic
            </TrackToggle>
            {cameras.devices.length > 1 && (
              <button type="button" onClick={flip} className="btn-outline">
                Flip camera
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
