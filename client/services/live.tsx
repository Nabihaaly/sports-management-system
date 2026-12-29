// Go Live (player feature). All routes need a logged-in player.
const API = process.env.NEXT_PUBLIC_API_URL;

export type LiveVisibility = "FRIENDS" | "PUBLIC";

export interface LiveStream {
  id: string;
  title: string;
  visibility: LiveVisibility;
  status: "LIVE" | "ENDED";
  startedAt: string;
  endedAt: string | null;
  hostUserId: string;
  host: {
    name: string;
    playerProfile: {
      id: string;
      displayName: string;
      profilePicture: string | null;
      city: string;
    } | null;
  };
  isFriend?: boolean;
  isHost?: boolean;
}

// What the browser needs to join the video room
export interface LiveConnection {
  token: string;
  url: string;
  isHost: boolean;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
    throw new Error(message || "Something went wrong");
  }
  return data as T;
}

export const hostName = (s: LiveStream) => s.host.playerProfile?.displayName || s.host.name;

// Streams I can watch now: my friends' streams and public ones
export const getWatchableStreams = () => request<LiveStream[]>("/live");

// My own running stream (null if I am not live)
export const getMyStream = () => request<{ stream: LiveStream | null }>("/live/mine");

// Is this player live, and am I allowed to watch? (profile page)
export const getStreamByProfile = (profileId: string) =>
  request<{ stream: LiveStream | null }>(`/live/by-profile/${encodeURIComponent(profileId)}`);

export const getStream = (id: string) => request<LiveStream>(`/live/${encodeURIComponent(id)}`);

export const startStream = (body: { title: string; visibility: LiveVisibility }) =>
  request<{ stream: LiveStream; token: string; url: string }>("/live/start", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const endStream = (id: string) =>
  request<{ id: string; status: string }>(`/live/${encodeURIComponent(id)}/end`, { method: "POST" });

export const getStreamToken = (id: string) =>
  request<LiveConnection>(`/live/${encodeURIComponent(id)}/token`);

// "12 min" / "1h 05m" since the stream started
export const liveSince = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just started";
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
};
