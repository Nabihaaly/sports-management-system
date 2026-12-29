// Public (no-login) venue data + reviews.
const API = process.env.NEXT_PUBLIC_API_URL;

export type WeekDayName =
  | "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

export interface Rating {
  average: number; // 0 when there are no reviews
  count: number;
}

// One row per sport at a venue
export interface VenueService {
  sport: string;
  courtCount: number;
  fromPricePKR: number;
  usualPricePKR: number | null; // set only when there is a discount
  discountPercent: number;
  openDays: string[];
}

export interface VenueSummary {
  id: string;
  venueName: string;
  address: string;
  city: string;
  images: string[];
  courtsPriceRange: string;
  courtCount: number;
  sports: string[];
  services: VenueService[];
  openDays: string[];
  maxDiscountPercent: number;
  rating: Rating;
}

export interface PublicCourt {
  id: string;
  courtName: string;
  sport: string;
  courtType: "INDOOR" | "OUTDOOR";
  maxPlayers: number;
  bookingDurationMinutes: number;
  description: string | null;
  pricePerSlotPKR: number;
  usualPricePKR: number | null;
  discountPercent: number;
  openingTime: string;
  closingTime: string;
  operatingDays: string[];
  openDays: string[]; // weekdays that have bookable slots
  images: string[];
  model3dUrl: string | null;
}

export interface VenueDetail {
  id: string;
  venueName: string;
  description: string | null;
  address: string;
  city: string;
  images: string[];
  sizeOfVenue: string;
  courtsPriceRange: string;
  contactPhone: string | null;
  courts: PublicCourt[];
  maxDiscountPercent: number;
  rating: Rating;
}

export interface Slot {
  id: string;
  startTime: string; // HH:mm
  endTime: string;
  status: "AVAILABLE" | "BOOKED";
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  author: { name: string; profilePicture: string | null };
}

export interface MyReview {
  review: { id: string; rating: number; comment: string | null; updatedAt: string } | null;
  canReview: boolean;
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

export const listVenues = () => request<VenueSummary[]>("/player/public-venues");

export const getVenueDetail = (venueId: string) =>
  request<VenueDetail>(`/player/public-venues/${encodeURIComponent(venueId)}`);

export const getCourtSlots = (courtId: string, date: string) =>
  request<{ slots: Slot[] }>(
    `/player/public-courts/${encodeURIComponent(courtId)}/slots?date=${encodeURIComponent(date)}`,
  );

export const getVenueReviews = (venueId: string) =>
  request<{ rating: Rating; reviews: Review[] }>(`/reviews/venue/${encodeURIComponent(venueId)}`);

// Player only
export const getMyReview = (venueId: string) =>
  request<MyReview>(`/reviews/venue/${encodeURIComponent(venueId)}/mine`);

export const saveReview = (venueId: string, body: { rating: number; comment?: string }) =>
  request<MyReview["review"]>(`/reviews/venue/${encodeURIComponent(venueId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
