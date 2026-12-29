// Online card payment (Safepay). Keys live only on the server.
const API = process.env.NEXT_PUBLIC_API_URL;

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "NEEDS_REFUND";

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

// Opens a Safepay payment for these held single bookings; returns the checkout page address.
export const startCardPayment = (bookingIds: string[], usePoints: boolean) =>
  request<{ paymentId: string; url: string }>("/payments/checkout", {
    method: "POST",
    body: JSON.stringify({ bookingIds, usePoints }),
  });

// Opens a Safepay payment for my own share of a split booking.
export const startShareCardPayment = (bookingId: string, usePoints: boolean) =>
  request<{ paymentId: string; url: string }>("/payments/checkout-share", {
    method: "POST",
    body: JSON.stringify({ bookingId, usePoints }),
  });

export const getPaymentStatus = (paymentId: string) =>
  request<{ id: string; status: PaymentStatus; amountPKR: number; bookingIds: string[]; note: string | null }>(
    `/payments/${encodeURIComponent(paymentId)}`,
  );
