const API = process.env.NEXT_PUBLIC_API_URL;

export interface MatchedPlayer {
  userId: string;
  profileId: string;
  displayName: string;
  areaName?: string | null;
  skillLevel: string | null;
  budget: number;
  overlapFrom: string;
  overlapUntil: string;
  score: number;
  reasons: string[];
  breakdown: {
    time: number;
    skill: number;
    budget: number;
  };
}

export interface MatchedPlayersResponse {
  myRequest: {
    preferredSport: string;
    availableFrom: string;
    availableUntil: string;
    budget: number;
  };
  court?: {
    venueName: string;
    courtName: string;
    perPlayerSharePKR: number;
  };
  matches: MatchedPlayer[];
}

export async function getBestMatchedPlayers(params?: {
  courtId?: string;
  limit?: number;
}): Promise<MatchedPlayersResponse> {
  const search = new URLSearchParams();
  if (params?.courtId) search.set("courtId", params.courtId);
  search.set("limit", String(Math.min(params?.limit ?? 10, 10)));

  const res = await fetch(
    `${API}/matchwith-players/matches?${search.toString()}`,
    { credentials: "include" },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data?.message)
      ? data.message.join(", ")
      : data?.message;
    throw new Error(msg || "Failed to load matched players");
  }
  return data as MatchedPlayersResponse;
}