import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { playerDashboardService } from '../playerDashboard/playerDashboard.service';
import { HOLD_MINUTES } from '../common/court-reservations';
import { maxRedeemablePoints, POINT_VALUE_PKR } from '../rewards/rewards.rules';
import { SafepayClient } from './safepay.client';

const CLIENT_URL = () => process.env.CLIENT_URL || 'http://localhost:3000';

// What a payment is for: whole single bookings, or one player's share
// of a split booking. Stored on the Payment row as a plain string.
type PaymentKind = 'SINGLE' | 'SPLIT_SHARE';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly safepay: SafepayClient,
    private readonly bookings: playerDashboardService,
  ) {}

  // The same preview the checkout page shows: points go booking by booking
  // while the balance allows. Returns the total Rs discount.
  private async previewPointsDiscount(userId: string, pricesPKR: number[]) {
    const account = await this.prisma.playerReward.findUnique({
      where: { userId },
      select: { balance: true },
    });
    let balance = account?.balance ?? 0;
    let discount = 0;
    for (const price of pricesPKR) {
      const points = maxRedeemablePoints(balance, price);
      balance -= points;
      discount += points * POINT_VALUE_PKR;
    }
    return discount;
  }

  // Opens the Safepay checkout page for a payment we just recorded.
  private async openCheckout(params: {
    userId: string;
    bookingIds: string[];
    amountPKR: number;
    kind: PaymentKind;
    usePoints: boolean;
    cancelUrl: string;
  }) {
    if (params.amountPKR <= 0) throw new BadRequestException('Nothing to pay');

    // Double-click guard: if an identical payment is already open (same player,
    // same bookings, same amount), send the player back to that one instead of
    // creating a second charge at Safepay.
    const existing = await this.prisma.payment.findFirst({
      where: {
        userId: params.userId,
        status: 'PENDING',
        kind: params.kind,
        usePoints: params.usePoints,
        amountPKR: params.amountPKR,
        bookingIds: { equals: params.bookingIds },
        tracker: { not: null },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (existing?.tracker) {
      const tbt = await this.safepay.createCheckoutToken();
      return {
        paymentId: existing.id,
        url: this.safepay.checkoutUrl({
          tracker: existing.tracker,
          tbt,
          redirectUrl: `${CLIENT_URL()}/payment/confirming?payment=${existing.id}`,
          cancelUrl: params.cancelUrl,
        }),
      };
    }

    const payment = await this.prisma.payment.create({
      data: {
        userId: params.userId,
        bookingIds: params.bookingIds,
        amountPKR: params.amountPKR,
        kind: params.kind,
        usePoints: params.usePoints,
      },
    });

    const tracker = await this.safepay.createSession(params.amountPKR, payment.id);
    await this.prisma.payment.update({ where: { id: payment.id }, data: { tracker } });
    const tbt = await this.safepay.createCheckoutToken();

    const url = this.safepay.checkoutUrl({
      tracker,
      tbt,
      redirectUrl: `${CLIENT_URL()}/payment/confirming?payment=${payment.id}`,
      cancelUrl: params.cancelUrl,
    });

    return { paymentId: payment.id, url };
  }

  // Player pays one or more of their own held single bookings.
  async startCheckout(userId: string, bookingIds: string[], usePoints = false) {
    const ids = [...new Set((bookingIds ?? []).map((id) => String(id).trim()).filter(Boolean))];
    if (ids.length === 0 || ids.length > 10) {
      throw new BadRequestException('Choose between 1 and 10 bookings to pay for');
    }

    const holdStart = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
    const bookings = await this.prisma.booking.findMany({
      where: {
        id: { in: ids },
        userId,
        status: 'PENDING',
        bookingType: 'SINGLE', // split shares go through startShareCheckout
        createdAt: { gt: holdStart },
      },
      select: { id: true, totalPricePKR: true, createdAt: true },
    });

    if (bookings.length !== ids.length) {
      throw new BadRequestException(
        'Some slots are no longer held for you. Please pick them again.',
      );
    }

    // Keep the same order the client previews points in (oldest hold first).
    bookings.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const prices = bookings.map((b) => b.totalPricePKR);
    const total = prices.reduce((sum, p) => sum + p, 0);
    const discount = usePoints ? await this.previewPointsDiscount(userId, prices) : 0;

    return this.openCheckout({
      userId,
      bookingIds: bookings.map((b) => b.id),
      amountPKR: total - discount,
      kind: 'SINGLE',
      usePoints: usePoints && discount > 0,
      cancelUrl: `${CLIENT_URL()}/checkout?bookingIds=${ids.join(',')}`,
    });
  }

  // Player pays their own share of a split booking.
  async startShareCheckout(userId: string, bookingId: string, usePoints = false) {
    const id = String(bookingId ?? '').trim();
    if (!id) throw new BadRequestException('bookingId is required');

    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (
      !booking ||
      booking.status !== 'PENDING' ||
      booking.bookingType !== 'SPLIT' ||
      booking.splitStatus !== 'READY_FOR_PAYMENT'
    ) {
      throw new BadRequestException('This booking is not ready for split payment.');
    }
    if (!booking.paymentExpiresAt || booking.paymentExpiresAt <= new Date()) {
      throw new BadRequestException('The 20-minute payment period has expired.');
    }

    const participant = await this.prisma.bookingParticipant.findUnique({
      where: { bookingId_userId: { bookingId: id, userId } },
    });
    if (!participant || participant.invitationStatus !== 'ACCEPTED') {
      throw new ForbiddenException('You are not an accepted participant in this booking.');
    }
    if (participant.paymentStatus === 'PAID') {
      throw new BadRequestException('Your share is already paid.');
    }

    const discount = usePoints
      ? await this.previewPointsDiscount(userId, [participant.amountPKR])
      : 0;

    return this.openCheckout({
      userId,
      bookingIds: [id],
      amountPKR: participant.amountPKR - discount,
      kind: 'SPLIT_SHARE',
      usePoints: usePoints && discount > 0,
      cancelUrl: `${CLIENT_URL()}/checkout?bookingId=${id}`,
    });
  }

  // The "Confirming payment" page asks this every few seconds.
  // If the webhook has not arrived yet, we ask Safepay ourselves.
  async getStatus(userId: string, paymentId: string) {
    // The confirming page may only have Safepay's tracker (track_...) if the
    // return redirect lost our payment id, so accept either.
    let payment = await this.prisma.payment.findFirst({
      where: { OR: [{ id: paymentId }, { tracker: paymentId }] },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.userId !== userId) throw new ForbiddenException();

    if (payment.status === 'PENDING' && payment.tracker) {
      try {
        if (await this.safepay.isPaid(payment.tracker)) {
          await this.markPaid(payment.id);
          payment = await this.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
        }
      } catch (e) {
        this.logger.warn(`Status check for ${paymentId} failed: ${(e as Error).message}`);
      }
    }

    return {
      id: payment.id,
      status: payment.status,
      amountPKR: payment.amountPKR,
      bookingIds: payment.bookingIds,
      note: payment.note,
    };
  }

  // Safepay calls this when a payment succeeds or fails.
  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.safepay.verifyWebhook(rawBody, signature)) {
      throw new ForbiddenException('Invalid signature');
    }

    let event: any;
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid JSON');
    }

    const tracker: string | undefined = event?.data?.tracker;
    const orderId: string | undefined = event?.data?.metadata?.order_id;
    const payment = await this.prisma.payment.findFirst({
      where: { OR: [tracker ? { tracker } : undefined, orderId ? { id: orderId } : undefined].filter(Boolean) as any },
    });

    if (!payment) {
      this.logger.warn(`Webhook ${event?.type} for unknown payment (tracker ${tracker})`);
      return { received: true };
    }

    if (event?.type === 'payment.succeeded') {
      await this.markPaid(payment.id);
    } else if (event?.type === 'payment.failed') {
      await this.prisma.payment.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: { status: 'FAILED' },
      });
    }

    return { received: true };
  }

  // Confirms the booking(s) once. Safe to call many times (webhook + status page).
  private async markPaid(paymentId: string) {
    const claimed = await this.prisma.payment.updateMany({
      where: { id: paymentId, status: 'PENDING' },
      data: { status: 'PAID', paidAt: new Date() },
    });
    if (claimed.count === 0) return; // already handled

    const payment = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const failed: string[] = [];

    for (const bookingId of payment.bookingIds) {
      try {
        // Reuses the existing booking logic (rewards included). If the points
        // can no longer be used (balance changed meanwhile), confirm without
        // them rather than losing a paid booking.
        await this.confirmOne(payment.kind as PaymentKind, payment.userId, bookingId, payment.usePoints);
      } catch (e) {
        failed.push(`${bookingId}: ${(e as Error).message}`);
        this.logger.error(`Paid but could not confirm booking ${bookingId}: ${(e as Error).message}`);
      }
    }

    if (failed.length > 0) {
      await this.prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: 'NEEDS_REFUND',
          note: `Paid, but could not be confirmed — ${failed.join(' | ')}`,
        },
      });
    }
  }

  private async confirmOne(kind: PaymentKind, userId: string, bookingId: string, usePoints: boolean) {
    // Duplicate-payment guard: confirmBooking / confirmSplitPayment answer
    // "already paid" politely, which would hide a double charge. If the
    // booking (or this player's share) is already paid, this payment is a
    // duplicate and must become NEEDS_REFUND instead.
    if (kind === 'SPLIT_SHARE') {
      const participant = await this.prisma.bookingParticipant.findUnique({
        where: { bookingId_userId: { bookingId, userId } },
        select: { paymentStatus: true },
      });
      if (participant?.paymentStatus === 'PAID') {
        throw new Error('this share was already paid by another payment (duplicate charge)');
      }
    } else {
      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        select: { status: true },
      });
      if (booking?.status === 'CONFIRMED') {
        throw new Error('this booking was already paid by another payment (duplicate charge)');
      }
    }

    const confirm = (points: boolean) =>
      kind === 'SPLIT_SHARE'
        ? this.bookings.confirmSplitPayment(userId, bookingId, { usePoints: points })
        : this.bookings.confirmBooking(userId, bookingId, { usePoints: points });

    try {
      await confirm(usePoints);
    } catch (e) {
      if (!usePoints) throw e;
      this.logger.warn(
        `Confirm with points failed for booking ${bookingId} (${(e as Error).message}); retrying without points`,
      );
      await confirm(false);
    }
  }
}
