
const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export interface TournamentVenue {
  id: string;
  venueName: string;
  courts: {
    id: string;
    courtName: string;
    sport: string;
  }[];
}

export interface CreateTournamentPayload {
  venueId: string;
  title: string;
  description: string;
  rules: string;
  tournamentDate: string;
  startTime: string;
  endTime: string;
  courtIds: string[];
  pricePKR: number;
  refereeIncluded: boolean;
  drinksIncluded: boolean;
  equipmentIncluded: boolean;
}

export interface TournamentPackageDetails {
  id: string;
  venueId: string;
  venueName?: string;
  title: string;
  description: string | null;
  rules: string;
  tournamentDate: string;
  startTime: string;
  endTime: string;
  courtCount: number;
  pricePKR: number;
  refereeIncluded: boolean;
  drinksIncluded: boolean;
  equipmentIncluded: boolean;
  status: TournamentPackageStatus;
  courtIds: string[];
  // Owner list only: number of counter-offers waiting for an answer
  pendingOfferCount?: number;
}

export type TournamentPackageStatus =
  | "AVAILABLE"
  | "LOCKED"
  | "BOOKED"
  | "CANCELLED";

async function handleResponse(response: Response) {
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message ||
        result.error ||
        "Something went wrong. Please try again."
    );
  }

  return result;
}

// ==========================================
// OWNER APIs
// ==========================================

// Get owner's venues and their courts
export async function getOwnerTournamentVenues(): Promise<{
  venues: TournamentVenue[];
}> {
  const response = await fetch(
    `${API_URL}/tournament/owner/venues`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return handleResponse(response);
}

// Create a tournament package
export async function createTournamentPackage(
  data: CreateTournamentPayload
) {
  const response = await fetch(`${API_URL}/tournament`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  return handleResponse(response);
}

// Get all tournament packages belonging to the owner
export async function getOwnerTournamentPackages(): Promise<{
  tournamentPackages: TournamentPackageDetails[];
}> {
  const response = await fetch(
    `${API_URL}/tournament/owner/packages`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return handleResponse(response);
}

// Get one tournament package for editing
export async function getOwnerTournamentPackage(
  id: string
): Promise<{ tournamentPackage: TournamentPackageDetails }> {
  const response = await fetch(
    `${API_URL}/tournament/owner/packages/${id}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return handleResponse(response);
}

// Update an existing tournament package
export async function updateTournamentPackage(
  id: string,
  data: CreateTournamentPayload
) {
  const response = await fetch(
    `${API_URL}/tournament/${id}`,
    {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }
  );

  return handleResponse(response);
}

// Get all available tournament packages for players
export async function getAvailableTournamentPackages(): Promise<{
  tournamentPackages: TournamentPackageDetails[];
}> {
  const response = await fetch(
    `${API_URL}/tournament/player/available`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return handleResponse(response);



}



export interface TournamentCourtDetails {
  id: string;
  courtName: string;
  sport: string;
  courtType: string;
  maxPlayers: number;
  description: string | null;
}

export interface TournamentVenueDetails {
  id: string;
  venueName: string;
  address: string;
  city: string;
  description: string | null;
}

export interface PlayerTournamentDetailsResponse {
  tournamentPackage: TournamentPackageDetails;
  venue: TournamentVenueDetails | null;
  courts: TournamentCourtDetails[];
  // The logged-in player's latest offer on this package, if any
  myOffer: PlayerTournamentOffer | null;
}

// Get details of one available tournament package
export async function getAvailableTournamentPackage(
  id: string
): Promise<PlayerTournamentDetailsResponse> {
  const response = await fetch(
    `${API_URL}/tournament/player/available/${id}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return handleResponse(response);
}


export interface CreateTournamentCounterOfferPayload {
  proposedPricePKR: number;
  proposedStartTime: string;
  proposedEndTime: string;
  message?: string;
}

export async function createTournamentCounterOffer(
  tournamentPackageId: string,
  data: CreateTournamentCounterOfferPayload,
) {
  const response = await fetch(
    `${API_URL}/tournament/player/available/${tournamentPackageId}/counter-offer`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    },
  );

  return handleResponse(response);
}

// ==========================================
// COUNTER-OFFER FLOW
// ==========================================

// Status shown to the player for one offer
export type PlayerOfferStatus =
  | "PENDING"
  | "ACCEPTED"
  | "CONFIRMED"
  | "REJECTED"
  | "EXPIRED";

export interface TournamentOfferBooking {
  id: string;
  status: "PENDING" | "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED";
  totalPricePKR?: number;
  startTime?: string | null;
  endTime?: string | null;
  paymentExpiresAt: string | null;
  paidAt: string | null;
}

export interface PlayerTournamentOffer {
  id: string;
  tournamentPackageId: string;
  proposedPricePKR: number;
  proposedStartTime: string;
  proposedEndTime: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  displayStatus: PlayerOfferStatus;
  respondedAt: string | null;
  createdAt: string;
  booking: TournamentOfferBooking | null;
  tournamentPackage?: {
    id: string;
    title: string;
    tournamentDate: string;
    startTime: string;
    endTime: string;
    pricePKR: number;
    courtCount: number;
    status: TournamentPackageStatus;
    venueName: string;
    address: string;
  };
}

export interface OwnerTournamentOffer {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  proposedPricePKR: number;
  proposedStartTime: string;
  proposedEndTime: string;
  message: string | null;
  respondedAt: string | null;
  createdAt: string;
  player: {
    id: string;
    name: string;
    email: string;
    city: string | null;
    skillLevel: string | null;
    profilePicture: string | null;
  };
  tournamentPackage: {
    id: string;
    title: string;
    tournamentDate: string;
    startTime: string;
    endTime: string;
    pricePKR: number;
    courtCount: number;
    status: TournamentPackageStatus;
    venueName: string;
  };
  booking: TournamentOfferBooking | null;
}

export interface ConflictingBooking {
  id: string;
  courtId: string;
  courtName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: string;
  bookingType: string;
  playerName: string;
}

// Thrown by acceptCounterOffer when normal bookings occupy the time.
export class BookingConflictError extends Error {
  conflicts: ConflictingBooking[];

  constructor(message: string, conflicts: ConflictingBooking[]) {
    super(message);
    this.name = "BookingConflictError";
    this.conflicts = conflicts;
  }
}

export interface TournamentNotifications {
  awaitingPayment: {
    bookingId: string;
    tournamentPackageId: string;
    title: string;
    tournamentDate: string;
    venueName: string;
    totalPricePKR: number;
    startTime: string | null;
    endTime: string | null;
    paymentExpiresAt: string;
  }[];
  rejected: {
    offerId: string;
    tournamentPackageId: string;
    title: string;
    tournamentDate: string;
    venueName: string;
    proposedPricePKR: number;
    respondedAt: string;
  }[];
  expired: {
    offerId: string;
    tournamentPackageId: string;
    title: string;
    tournamentDate: string;
    venueName: string;
    totalPricePKR: number;
    paymentExpiresAt: string | null;
  }[];
}

const jsonRequest = (method: string, body?: unknown): RequestInit => ({
  method,
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
  },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});

// ---------- Owner ----------

export async function getOwnerCounterOffers(): Promise<{
  offers: OwnerTournamentOffer[];
}> {
  const response = await fetch(
    `${API_URL}/tournament/owner/offers`,
    jsonRequest("GET"),
  );

  return handleResponse(response);
}

// Pass overrideBookingIds only after the owner chose "Proceed"
// in the conflict dialog.
export async function acceptCounterOffer(
  offerId: string,
  overrideBookingIds?: string[],
) {
  const response = await fetch(
    `${API_URL}/tournament/owner/offers/${offerId}/accept`,
    jsonRequest("POST", { overrideBookingIds }),
  );

  if (response.status === 409) {
    const result = await response.json().catch(() => ({}));

    if (result.code === "BOOKING_CONFLICT") {
      throw new BookingConflictError(
        result.message,
        result.conflicts || [],
      );
    }

    throw new Error(
      result.message || "This offer could not be accepted.",
    );
  }

  return handleResponse(response);
}

export async function rejectCounterOffer(offerId: string) {
  const response = await fetch(
    `${API_URL}/tournament/owner/offers/${offerId}/reject`,
    jsonRequest("POST"),
  );

  return handleResponse(response);
}

// ---------- Player ----------

export async function getMyTournamentOffers(): Promise<{
  offers: PlayerTournamentOffer[];
}> {
  const response = await fetch(
    `${API_URL}/tournament/player/offers`,
    jsonRequest("GET"),
  );

  return handleResponse(response);
}

export async function getTournamentNotifications(): Promise<TournamentNotifications> {
  const response = await fetch(
    `${API_URL}/tournament/player/notifications`,
    jsonRequest("GET"),
  );

  return handleResponse(response);
}

// usePoints: apply the allowed reward-points discount (server decides amount)
export async function payTournamentBooking(
  bookingId: string,
  usePoints = false,
) {
  const response = await fetch(
    `${API_URL}/tournament/player/bookings/${bookingId}/pay`,
    jsonRequest("POST", { usePoints }),
  );

  return handleResponse(response);
}

// Mark rejected/expired tournament notices as read so the bell hides them.
export async function markTournamentNotificationsSeen(offerIds: string[]) {
  const response = await fetch(
    `${API_URL}/tournament/player/notifications/seen`,
    jsonRequest("POST", { offerIds }),
  );

  return handleResponse(response);
}
