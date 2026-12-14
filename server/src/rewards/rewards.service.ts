import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma, RewardTier } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import {
  MAX_DISCOUNT_RATE,
  MIN_POINTS_TO_REDEEM,
  NOTICE_HOURS,
  POINT_VALUE_PKR,
  TIERS,
  TOURNAMENT_POINTS_MULTIPLIER,
  maxRedeemablePoints,
  pointsForBooking,
  tierForBookings,
  tierRank,
  tierRule,
} from './rewards.rules';

// Works both with the normal client and inside a transaction.
type Db = Prisma.TransactionClient | PrismaService;

// Which booking a points change is about.
export type RewardRef =
  | { bookingId: string; tournamentBookingId?: undefined }
  | { tournamentBookingId: string; bookingId?: undefined };

export type EarnResult = {
  points: number;
  tier: RewardTier;
  tierChanged: boolean;
};

@Injectable()
export class RewardsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Booking count and account ----------

  // Paid bookings that count toward the tier. Cancelled bookings don't count.
  async countPaidBookings(db: Db, userId: string) {
    const single = await db.booking.count({
      where: {
        userId,
        bookingType: 'SINGLE',
        status: 'CONFIRMED',
      },
    });

    // Every player who paid a share of a confirmed split booking
    const split = await db.bookingParticipant.count({
      where: {
        userId,
        paymentStatus: 'PAID',
        booking: {
          bookingType: 'SPLIT',
          status: 'CONFIRMED',
        },
      },
    });

    const tournament = await db.tournamentBooking.count({
      where: {
        userId,
        status: 'CONFIRMED',
      },
    });

    return single + split + tournament;
  }

  // The player's reward account. Created on first use: existing players
  // start at the tier their past paid bookings give them, with 0 points.
  // countOffset excludes a booking that was just paid in the current
  // transaction, so that booking can still trigger a "level up".
  private async getAccount(db: Db, userId: string, countOffset = 0) {
    const existing = await db.playerReward.findUnique({
      where: { userId },
    });

    if (existing) return existing;

    const pastBookings = Math.max(
      0,
      (await this.countPaidBookings(db, userId)) - countOffset,
    );

    // skipDuplicates: if another request created it first, keep that one
    // (a plain create would abort the whole transaction on conflict).
    await db.playerReward.createMany({
      data: [
        {
          userId,
          balance: 0,
          tier: tierForBookings(pastBookings),
        },
      ],
      skipDuplicates: true,
    });

    return db.playerReward.findUniqueOrThrow({ where: { userId } });
  }

  private refWhere(ref: RewardRef) {
    return ref.bookingId
      ? { bookingId: ref.bookingId }
      : { tournamentBookingId: ref.tournamentBookingId };
  }

  // Records a tier change (if any) after the booking count changed.
  private async syncTier(
    db: Db,
    userId: string,
    currentTier: RewardTier,
    newTier: RewardTier,
  ) {
    if (newTier === currentTier) return false;

    const up = tierRank(newTier) > tierRank(currentTier);

    await db.playerReward.update({
      where: { userId },
      data: { tier: newTier },
    });

    await db.rewardTransaction.create({
      data: {
        userId,
        type: up ? 'TIER_UP' : 'TIER_DOWN',
        points: 0,
        tier: newTier,
        reason: up
          ? `Reached ${tierRule(newTier).label} level`
          : `Moved to ${tierRule(newTier).label} level after a cancelled booking`,
      },
    });

    return true;
  }

  // ---------- Earning ----------

  // Call inside the payment transaction, AFTER the booking is marked paid.
  // Gives points once per booking, at the tier reached with this booking.
  async awardForPaidBooking(
    db: Db,
    params: {
      userId: string;
      ref: RewardRef;
      kind: 'COURT' | 'TOURNAMENT';
      reason: string;
    },
  ): Promise<EarnResult | null> {
    const { userId, ref, kind, reason } = params;

    const already = await db.rewardTransaction.findFirst({
      where: { userId, type: 'EARNED', ...this.refWhere(ref) },
      select: { id: true },
    });

    if (already) return null;

    const account = await this.getAccount(db, userId, 1);
    const bookingCount = await this.countPaidBookings(db, userId);
    const newTier = tierForBookings(bookingCount);
    const points = pointsForBooking(newTier, kind);

    await db.rewardTransaction.create({
      data: {
        userId,
        type: 'EARNED',
        points,
        reason,
        ...this.refWhere(ref),
      },
    });

    await db.playerReward.update({
      where: { userId },
      data: { balance: { increment: points } },
    });

    const tierChanged = await this.syncTier(
      db,
      userId,
      account.tier,
      newTier,
    );

    return { points, tier: newTier, tierChanged };
  }

  // ---------- Using points ----------

  // Call inside the payment transaction. Uses the most points allowed
  // (at least 100 points, at most 20% of the price) and returns the
  // discount in Rs. The server decides the amount; the page never does.
  async redeemForPayment(
    db: Db,
    params: {
      userId: string;
      pricePKR: number;
      ref: RewardRef;
      reason: string;
    },
  ): Promise<number> {
    const { userId, pricePKR, ref, reason } = params;

    const account = await this.getAccount(db, userId);
    const points = maxRedeemablePoints(account.balance, pricePKR);

    if (points <= 0) {
      throw new BadRequestException(
        account.balance < MIN_POINTS_TO_REDEEM
          ? `You need at least ${MIN_POINTS_TO_REDEEM} points to use them.`
          : 'Points cannot be used on this payment.',
      );
    }

    const already = await db.rewardTransaction.findFirst({
      where: { userId, type: 'REDEEMED', ...this.refWhere(ref) },
      select: { id: true },
    });

    if (already) {
      throw new BadRequestException(
        'Points were already used on this booking.',
      );
    }

    // Only succeeds if the balance is still high enough (no overspending
    // when two payments happen at the same time).
    const updated = await db.playerReward.updateMany({
      where: {
        userId,
        balance: { gte: points },
      },
      data: {
        balance: { decrement: points },
      },
    });

    if (updated.count === 0) {
      throw new ConflictException(
        'Your points balance changed. Please try again.',
      );
    }

    await db.rewardTransaction.create({
      data: {
        userId,
        type: 'REDEEMED',
        points: -points,
        reason,
        ...this.refWhere(ref),
      },
    });

    return points * POINT_VALUE_PKR;
  }

  // ---------- Cancellation after payment ----------

  // Call inside the transaction that cancels a paid (or partly paid)
  // booking, AFTER its status is CANCELLED. For every player involved:
  //  - points they used on it are returned
  //  - points they earned from it are taken back (never below 0)
  //  - their tier is recalculated
  async reverseForCancelledBooking(db: Db, ref: RewardRef) {
    const rows = await db.rewardTransaction.findMany({
      where: {
        ...this.refWhere(ref),
        type: { in: ['EARNED', 'REDEEMED', 'REVERSED', 'REFUNDED'] },
      },
    });

    const userIds = [...new Set(rows.map((row) => row.userId))];

    for (const userId of userIds) {
      const mine = rows.filter((row) => row.userId === userId);
      const has = (type: string) => mine.find((row) => row.type === type);

      const account = await this.getAccount(db, userId);

      // 1. Return used points first (better for the player).
      const redeemed = has('REDEEMED');
      if (redeemed && !has('REFUNDED')) {
        const refund = Math.abs(redeemed.points);

        await db.playerReward.update({
          where: { userId },
          data: { balance: { increment: refund } },
        });

        await db.rewardTransaction.create({
          data: {
            userId,
            type: 'REFUNDED',
            points: refund,
            reason: 'Points returned: booking was cancelled',
            ...this.refWhere(ref),
          },
        });
      }

      // 2. Take back earned points, but never below 0.
      const earned = has('EARNED');
      if (earned && !has('REVERSED')) {
        const current = await db.playerReward.findUniqueOrThrow({
          where: { userId },
        });
        const takeBack = Math.min(earned.points, Math.max(0, current.balance));

        if (takeBack > 0) {
          await db.playerReward.update({
            where: { userId },
            data: { balance: { decrement: takeBack } },
          });
        }

        await db.rewardTransaction.create({
          data: {
            userId,
            type: 'REVERSED',
            points: -takeBack,
            reason:
              takeBack < earned.points
                ? `Points taken back: booking was cancelled (${earned.points - takeBack} already spent, written off)`
                : 'Points taken back: booking was cancelled',
            ...this.refWhere(ref),
          },
        });
      }

      // 3. The cancelled booking no longer counts toward the tier.
      const bookingCount = await this.countPaidBookings(db, userId);
      await this.syncTier(
        db,
        userId,
        account.tier,
        tierForBookings(bookingCount),
      );
    }
  }

  // ---------- Player-facing data ----------

  // Rewards page: balance, tier, progress, rules and history
  async getMyRewards(userId: string) {
    const account = await this.getAccount(this.prisma, userId);
    const bookingCount = await this.countPaidBookings(this.prisma, userId);

    const currentIndex = tierRank(account.tier);
    const next = TIERS[currentIndex + 1] ?? null;
    const current = tierRule(account.tier);

    const history = await this.prisma.rewardTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        type: true,
        points: true,
        reason: true,
        tier: true,
        createdAt: true,
      },
    });

    return {
      balance: account.balance,
      tier: account.tier,
      tierLabel: current.label,
      bookingCount,
      nextTier: next
        ? {
            tier: next.tier,
            label: next.label,
            minBookings: next.minBookings,
            bookingsNeeded: Math.max(0, next.minBookings - bookingCount),
            // Progress from the start of the current tier to the next one
            progressPercent: Math.min(
              100,
              Math.round(
                ((bookingCount - current.minBookings) /
                  (next.minBookings - current.minBookings)) *
                  100,
              ),
            ),
          }
        : null,
      tiers: TIERS.map((rule) => ({
        tier: rule.tier,
        label: rule.label,
        minBookings: rule.minBookings,
        pointsPerBooking: rule.pointsPerBooking,
        pointsPerTournament: rule.pointsPerBooking * TOURNAMENT_POINTS_MULTIPLIER,
      })),
      rules: {
        pointValuePKR: POINT_VALUE_PKR,
        minPointsToRedeem: MIN_POINTS_TO_REDEEM,
        maxDiscountPercent: Math.round(MAX_DISCOUNT_RATE * 100),
      },
      history,
    };
  }

  // Bell notices: "You earned X points" and "You reached Silver level",
  // for 24 hours or until read.
  async getNotifications(userId: string) {
    const since = new Date(Date.now() - NOTICE_HOURS * 60 * 60 * 1000);

    const notices = await this.prisma.rewardTransaction.findMany({
      where: {
        userId,
        type: { in: ['EARNED', 'TIER_UP'] },
        seenAt: null,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        points: true,
        reason: true,
        tier: true,
        createdAt: true,
      },
    });

    return {
      notices: notices.map((notice) => ({
        ...notice,
        tierLabel: notice.tier ? tierRule(notice.tier).label : null,
      })),
    };
  }

  async markNotificationsSeen(userId: string, ids: unknown) {
    const list = Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === 'string')
      : [];

    if (list.length === 0) return { updated: 0 };

    const result = await this.prisma.rewardTransaction.updateMany({
      where: {
        id: { in: list },
        userId,
        type: { in: ['EARNED', 'TIER_UP'] },
        seenAt: null,
      },
      data: { seenAt: new Date() },
    });

    return { updated: result.count };
  }
}
