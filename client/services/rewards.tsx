const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export type RewardTier = "BRONZE" | "SILVER" | "GOLD";

export type RewardTransactionType =
  | "EARNED"
  | "REDEEMED"
  | "REVERSED"
  | "REFUNDED"
  | "TIER_UP"
  | "TIER_DOWN";

export interface RewardRules {
  pointValuePKR: number;
  minPointsToRedeem: number;
  maxDiscountPercent: number;
}

export interface MyRewards {
  balance: number;
  tier: RewardTier;
  tierLabel: string;
  bookingCount: number;
  nextTier: {
    tier: RewardTier;
    label: string;
    minBookings: number;
    bookingsNeeded: number;
    progressPercent: number;
  } | null;
  tiers: {
    tier: RewardTier;
    label: string;
    minBookings: number;
    pointsPerBooking: number;
    pointsPerTournament: number;
  }[];
  rules: RewardRules;
  history: {
    id: string;
    type: RewardTransactionType;
    points: number;
    reason: string;
    tier: RewardTier | null;
    createdAt: string;
  }[];
}

export interface RewardNotice {
  id: string;
  type: "EARNED" | "TIER_UP";
  points: number;
  reason: string;
  tier: RewardTier | null;
  tierLabel: string | null;
  createdAt: string;
}

// Returned by payment endpoints when points were earned
export interface EarnedReward {
  points: number;
  tier: RewardTier;
  tierChanged: boolean;
}

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      Array.isArray(data?.message)
        ? data.message.join(", ")
        : data?.message || "Something went wrong. Please try again."
    );
  }

  return data;
}

export function getMyRewards(): Promise<MyRewards> {
  return request("/rewards/me");
}

export function getRewardNotifications(): Promise<{ notices: RewardNotice[] }> {
  return request("/rewards/notifications");
}

export function markRewardNotificationsSeen(ids: string[]) {
  return request("/rewards/notifications/seen", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

// Same rule as the server (preview only: the server decides at payment).
// Returns how many points can be used on a price; 0 = not allowed.
export function previewRedeemablePoints(
  balance: number,
  pricePKR: number,
  rules: RewardRules
) {
  if (balance < rules.minPointsToRedeem || pricePKR <= 0) return 0;

  const capPKR = Math.floor((pricePKR * rules.maxDiscountPercent) / 100);
  const capPoints = Math.floor(capPKR / rules.pointValuePKR);

  return Math.max(0, Math.min(balance, capPoints));
}

export const TIER_STYLES: Record<RewardTier, string> = {
  BRONZE: "bg-[#c98a4b] text-white",
  SILVER: "bg-[#a8b0ba] text-ink",
  GOLD: "bg-[#e3b53c] text-ink",
};
