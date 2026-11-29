
const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export interface TournamentVenue {
  id: string;
  venueName: string;
  courts: {
    id: string;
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
  status: "AVAILABLE" | "BOOKED" | "CANCELLED";
  courtIds: string[];
}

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
