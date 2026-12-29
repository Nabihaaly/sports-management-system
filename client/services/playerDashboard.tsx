
const API = process.env.NEXT_PUBLIC_API_URL;

// Every call sends the login cookie and throws the backend error message.
async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    headers: options.body
      ? { "Content-Type": "application/json" }
      : undefined,
    ...options,
  });

  if (!response.ok) {
    let message = "Something went wrong";

    try {
      const data = await response.json();
      message = Array.isArray(data.message)
        ? data.message.join(", ")
        : data.message || message;
    } catch {}

    throw new Error(message);
  }

  return response.json();
}

export async function getPlayerData() {
  return request("/player/");
}

// landing page: public venues (no login needed)
export function getPublicVenues() {
  return request("/player/public-venues");
}

// page 1: venues list
export function getVenues() {
  return request("/player/venues");
}

// Venue / court / slots are readable without login (public routes).
// Booking calls below still need a logged-in player.
export function getVenue(venueId: string) {
  return request(`/player/public-venues/${venueId}`);
}

export function getCourt(courtId: string) {
  return request(`/player/public-courts/${courtId}`);
}

export function getSlots(courtId: string, date: string) {
  return request(
    `/player/public-courts/${courtId}/slots?date=${encodeURIComponent(date)}`
  );
}

// Existing single booking — unchanged.
export function createBooking(body: {
  courtId: string;
  date: string;
  startTime: string;
}) {
  return request("/player/bookings", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// New split booking.
export function createSplitBooking(body: {
  courtId: string;
  date: string;
  startTime: string;
  invitedUserIds: string[];
}) {
  return request("/player/bookings/split", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// Existing checkout functions.
export function getBooking(id: string) {
  return request(`/player/bookings/${id}`);
}

// usePoints: apply the allowed reward-points discount (server decides amount)
export function confirmBooking(id: string, usePoints = false) {
  return request(`/player/bookings/${id}/confirm`, {
    method: "POST",
    body: JSON.stringify({ usePoints }),
  });
}

// All my bookings (upcoming, past, cancelled) for the account page.
export function getMyBookings() {
  return request("/player/bookings");
}

export function getHeldBookings() {
  return request("/player/bookings/held");
}

// Get the logged-in player's accepted friends.
export function getAcceptedFriends() {
  return request("/friends/accepted");
}

// Get split invitations received by the logged-in player.
export function getSplitInvitations() {
  return request("/player/bookings/invitations");
}

// Accept a split invitation.
export function acceptSplitInvitation(bookingId: string) {
  return request(`/player/bookings/${bookingId}/accept-invitation`, {
    method: "POST",
  });
}

// Creator withdraws a split booking while friends have not all accepted yet.
export function withdrawSplitBooking(bookingId: string) {
  return request(`/player/bookings/${bookingId}/withdraw`, {
    method: "POST",
  });
}

// Decline a split invitation.
export function declineSplitInvitation(bookingId: string) {
  return request(`/player/bookings/${bookingId}/decline-invitation`, {
    method: "POST",
  });
}

// Record a participant's payment confirmation.
// This is a development placeholder, not a real payment gateway.
export function confirmSplitPayment(bookingId: string, usePoints = false) {
  return request(`/player/bookings/${bookingId}/pay`, {
    method: "POST",
    body: JSON.stringify({ usePoints }),
  });
}

export function createMatchRequest(body: {
  preferredSport: string;
  availableFrom: string;
  availableUntil: string;
  budget: number;
}) {
  return request("/matchwith-players", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
