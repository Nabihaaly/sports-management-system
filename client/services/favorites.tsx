// Saved ("favourite") venues — players only.
const API = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { credentials: "include", ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
    throw new Error(message || "Something went wrong");
  }
  return data as T;
}

// Ids of the venues I saved, newest first
export const getFavoriteIds = () => request<string[]>("/favorites");

export const addFavorite = (venueId: string) =>
  request<{ venueId: string; saved: true }>(`/favorites/${encodeURIComponent(venueId)}`, { method: "POST" });

export const removeFavorite = (venueId: string) =>
  request<{ venueId: string; saved: false }>(`/favorites/${encodeURIComponent(venueId)}`, { method: "DELETE" });
