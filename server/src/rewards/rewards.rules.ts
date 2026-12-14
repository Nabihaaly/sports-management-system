import { RewardTier } from '@prisma/client';

// All reward numbers live here so they are easy to change.

// 1 point = Rs 1 discount
export const POINT_VALUE_PKR = 1;

// A player needs at least this many points to use them.
export const MIN_POINTS_TO_REDEEM = 100;

// Points can cover at most this share of a price.
export const MAX_DISCOUNT_RATE = 0.2;

// Tournament bookings earn this many times the normal points
// (but still count as one booking toward the tier).
export const TOURNAMENT_POINTS_MULTIPLIER = 2;

// Notices in the bell show for this long (or until read).
export const NOTICE_HOURS = 24;

export type TierRule = {
  tier: RewardTier;
  label: string;
  minBookings: number;
  pointsPerBooking: number;
};

// Ordered from lowest to highest.
export const TIERS: TierRule[] = [
  { tier: 'BRONZE', label: 'Bronze', minBookings: 0, pointsPerBooking: 10 },
  { tier: 'SILVER', label: 'Silver', minBookings: 10, pointsPerBooking: 15 },
  { tier: 'GOLD', label: 'Gold', minBookings: 25, pointsPerBooking: 25 },
];

export function tierRule(tier: RewardTier): TierRule {
  return TIERS.find((rule) => rule.tier === tier)!;
}

// Tier for a number of paid bookings.
export function tierForBookings(count: number): RewardTier {
  let current = TIERS[0];

  for (const rule of TIERS) {
    if (count >= rule.minBookings) current = rule;
  }

  return current.tier;
}

export function tierRank(tier: RewardTier) {
  return TIERS.findIndex((rule) => rule.tier === tier);
}

// Points earned for one paid booking at a tier.
export function pointsForBooking(
  tier: RewardTier,
  kind: 'COURT' | 'TOURNAMENT',
) {
  const base = tierRule(tier).pointsPerBooking;
  return kind === 'TOURNAMENT' ? base * TOURNAMENT_POINTS_MULTIPLIER : base;
}

// Largest number of points usable on a price with a given balance.
// 0 means points cannot be used.
export function maxRedeemablePoints(balance: number, pricePKR: number) {
  if (balance < MIN_POINTS_TO_REDEEM || pricePKR <= 0) {
    return 0;
  }

  const capPKR = Math.floor(pricePKR * MAX_DISCOUNT_RATE);
  const capPoints = Math.floor(capPKR / POINT_VALUE_PKR);

  return Math.max(0, Math.min(balance, capPoints));
}
