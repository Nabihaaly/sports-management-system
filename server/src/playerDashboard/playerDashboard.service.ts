import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma, WeekDay } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  HOLD_MINUTES,
  TIME_ZONE,
  TimeWindow,
  activeBookingCondition,
  getTournamentReservations,
  toMinutes,
  toWindow,
  windowsOverlap,
} from '../common/court-reservations';
import { TX_OPTIONS } from '../common/transaction-options';
import { RewardsService } from '../rewards/rewards.service';

const DAYS: WeekDay[] = [
  WeekDay.SUNDAY,
  WeekDay.MONDAY,
  WeekDay.TUESDAY,
  WeekDay.WEDNESDAY,
  WeekDay.THURSDAY,
  WeekDay.FRIDAY,
  WeekDay.SATURDAY,
];

const SPLIT_INVITATION_MINUTES = 30;
const SPLIT_PAYMENT_MINUTES = 20;

type TournamentWindow = TimeWindow;

@Injectable()
export class playerDashboardService {
  constructor(
    private prisma: PrismaService,
    private rewards: RewardsService,
  ) {}

  // ---------- 0. Player dashboard ----------

  async getData() {
    return {
      message: 'Player dashboard API is working',
    };
  }

  // ---------- Common date validation ----------

  private validateBookingDate(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      throw new BadRequestException('date must be YYYY-MM-DD');
    }

    const selectedDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(selectedDate.getTime()) ||
      selectedDate.toISOString().slice(0, 10) !== date
    ) {
      throw new BadRequestException('Invalid calendar date');
    }

    const dateParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());

    const year = dateParts.find(
      (part) => part.type === 'year',
    )!.value;

    const month = dateParts.find(
      (part) => part.type === 'month',
    )!.value;

    const day = dateParts.find(
      (part) => part.type === 'day',
    )!.value;

    const todayInPakistan = `${year}-${month}-${day}`;

    if (date.substring(0, 4) !== year) {
      throw new BadRequestException(
        `Bookings are only allowed in the current year (${year})`,
      );
    }

    if (date < todayInPakistan) {
      throw new BadRequestException('Past dates cannot be booked');
    }

    return selectedDate;
  }

  // ---------- Time helpers ----------
  // The rules live in common/court-reservations.ts so that tournaments
  // and normal bookings decide "is this court free?" the same way.

  private toMinutes(time: string | null | undefined): number | null {
    return toMinutes(time);
  }

  private toWindow(
    startTime: string,
    endTime: string,
  ): TournamentWindow | null {
    return toWindow(startTime, endTime);
  }

  // ---------- Common tournament lookup ----------

  // Loads every active tournament window for a court on a date.
  // AVAILABLE, LOCKED and BOOKED packages reserve their courts.
  // CANCELLED packages do not block slots.
  private async getTournamentWindows(
    db: Pick<Prisma.TransactionClient, 'tournamentPackageCourt'>,
    courtId: string,
    selectedDate: Date,
  ): Promise<TournamentWindow[]> {
    const reservations = await getTournamentReservations(
      db,
      [courtId],
      selectedDate,
    );

    return reservations.map(({ start, end }) => ({ start, end }));
  }

  private isSlotInTournament(
    startTime: string,
    endTime: string,
    tournamentWindows: TournamentWindow[],
  ) {
    if (tournamentWindows.length === 0) {
      return false;
    }

    const slotWindow = this.toWindow(startTime, endTime);

    // If the slot time can't be read, treat it as blocked on tournament days.
    if (!slotWindow) {
      return true;
    }

    return tournamentWindows.some((tournament) =>
      windowsOverlap(slotWindow, tournament),
    );
  }

  // ---------- Common booking conflict condition ----------

  private getActiveBookingCondition(now: Date) {
    return activeBookingCondition(now);
  }

  // ---------- 1. All venues ----------

  async getVenues() {
    const venues =
      await this.prisma.venueApplicationDetails.findMany({
        where: {
          status: 'APPROVED',
          isActive: true,
        },
        select: {
          id: true,
          venueName: true,
          address: true,
          city: true,
          images: true,
          courtsPriceRange: true,
          courts: {
            where: { isActive: true },
            select: { sport: true },
          },
        },
      });

    return venues.map(({ courts, ...venue }) => ({
      ...venue,
      courtCount: courts.length,
      sports: [...new Set(courts.map((court) => court.sport))],
    }));
  }

  // ---------- 2. One venue + its courts ----------

  async getVenue(venueId: string) {
    const venue =
      await this.prisma.venueApplicationDetails.findFirst({
        where: {
          id: venueId,
          status: 'APPROVED',
          isActive: true,
        },
        select: {
          id: true,
          venueName: true,
          description: true,
          address: true,
          city: true,
          images: true,
          sizeOfVenue: true,
          courtsPriceRange: true,
          courts: {
            where: { isActive: true },
          },
        },
      });

    if (!venue) {
      throw new NotFoundException('Venue not found');
    }

    return venue;
  }

  // ---------- 2b. One court with active availability ----------

  async getCourt(courtId: string) {
    const court = await this.prisma.court.findFirst({
      where: {
        id: courtId,
        isActive: true,
        venue: {
          status: 'APPROVED',
          isActive: true,
        },
      },
      include: {
        venue: {
          select: {
            id: true,
            venueName: true,
            address: true,
            city: true,
            status: true,
            isActive: true,
          },
        },
        availabilities: {
          where: {
            isActive: true,
          },
          orderBy: [
            { dayOfWeek: 'asc' },
            { startTime: 'asc' },
          ],
        },
      },
    });

    if (!court) {
      throw new NotFoundException('Court not found');
    }

    return court;
  }

  // ---------- 3. Exact availability rows for a selected date ----------

  async getSlots(courtId: string, date: string) {
    const selectedDate = this.validateBookingDate(date);

    const court = await this.prisma.court.findFirst({
      where: {
        id: courtId,
        isActive: true,
        venue: {
          status: 'APPROVED',
          isActive: true,
        },
      },
      include: {
        venue: {
          select: {
            id: true,
            venueName: true,
          },
        },
        availabilities: {
          where: {
            isActive: true,
          },
        },
      },
    });

    if (!court) {
      throw new NotFoundException('Court not found');
    }

    const day: WeekDay = DAYS[selectedDate.getUTCDay()];

    const availabilityRows = court.availabilities
      .filter((availability) => availability.dayOfWeek === day)
      .sort(
        (a, b) =>
          (this.toMinutes(a.startTime) ?? 0) -
          (this.toMinutes(b.startTime) ?? 0),
      );

    const now = new Date();

    const bookings = await this.prisma.booking.findMany({
      where: {
        courtId,
        bookingDate: date,
        ...this.getActiveBookingCondition(now),
      },
      select: {
        startTime: true,
        endTime: true,
      },
    });

    const bookedSlots = new Set(
      bookings.map(
        (booking) => `${booking.startTime}|${booking.endTime}`,
      ),
    );

    const tournamentWindows = await this.getTournamentWindows(
      this.prisma,
      courtId,
      selectedDate,
    );

    const slots = availabilityRows.map((availability) => {
      const isBooked = bookedSlots.has(
        `${availability.startTime}|${availability.endTime}`,
      );

      const isTournamentReserved = this.isSlotInTournament(
        availability.startTime,
        availability.endTime,
        tournamentWindows,
      );

      let status = 'AVAILABLE';

      if (isBooked) {
        status = 'BOOKED';
      } else if (isTournamentReserved) {
        status = 'TOURNAMENT';
      }

      return {
        id: availability.id,
        startTime: availability.startTime,
        endTime: availability.endTime,
        status,
      };
    });

    return {
      court: {
        id: court.id,
        courtName: court.courtName,
        sport: court.sport,
        pricePerSlotPKR: court.pricePerSlotPKR,
        venueId: court.venue.id,
        venueName: court.venue.venueName,
      },
      slots,
    };
  }

  // ---------- 4. Create an ordinary single booking ----------

  async createBooking(
    userId: string,
    body: {
      courtId: string;
      date: string;
      startTime: string;
    },
  ) {
    const { courtId, date, startTime } = body;

    const selectedDate = this.validateBookingDate(date);
    const day: WeekDay = DAYS[selectedDate.getUTCDay()];

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const court = await tx.court.findFirst({
            where: {
              id: courtId,
              isActive: true,
              venue: {
                status: 'APPROVED',
                isActive: true,
              },
            },
          });

          if (!court) {
            throw new NotFoundException('Court not found');
          }

          const slot = await tx.courtAvailability.findFirst({
            where: {
              courtId,
              dayOfWeek: day,
              startTime,
              isActive: true,
            },
          });

          if (!slot) {
            throw new BadRequestException(
              'That slot does not exist for this court and day',
            );
          }

          const now = new Date();

          const existingBooking =
            await tx.booking.findFirst({
              where: {
                courtId,
                bookingDate: date,
                startTime: slot.startTime,
                endTime: slot.endTime,
                ...this.getActiveBookingCondition(now),
              },
            });

          if (existingBooking) {
            throw new ConflictException(
              'That slot was just taken. Please select another slot.',
            );
          }

          // Check whether this slot overlaps a tournament reservation.
          const tournamentWindows = await this.getTournamentWindows(
            tx,
            courtId,
            selectedDate,
          );

          if (
            this.isSlotInTournament(
              slot.startTime,
              slot.endTime,
              tournamentWindows,
            )
          ) {
            throw new ConflictException(
              'This slot is reserved for a tournament. Please select another slot.',
            );
          }

          return tx.booking.create({
            data: {
              userId,
              courtId,
              bookingDate: date,
              startTime: slot.startTime,
              endTime: slot.endTime,
              totalPricePKR: court.pricePerSlotPKR,
              status: 'PENDING',
              bookingType: 'SINGLE',
            },
          });
        },
        {
          isolationLevel: 'Serializable',
        },
      );
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'This slot is being booked by another player. Please try again.',
        );
      }

      throw error;
    }
  }

  // ---------- 5. Checkout page data ----------

  async getBooking(userId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        court: {
          include: {
            venue: true,
          },
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const isCreator = booking.userId === userId;

    const currentParticipant = booking.participants.find(
      (participant) => participant.userId === userId,
    );

    if (!isCreator && !currentParticipant) {
      throw new ForbiddenException(
        'You are not a participant in this booking.',
      );
    }

    const now = new Date();

    const holdExpiresAt =
      booking.bookingType === 'SINGLE'
        ? new Date(
            booking.createdAt.getTime() +
              HOLD_MINUTES * 60 * 1000,
          )
        : booking.splitStatus === 'INVITING'
          ? booking.invitationExpiresAt
          : booking.paymentExpiresAt;

    return {
      id: booking.id,
      status: booking.status,
      bookingDate: booking.bookingDate,
      startTime: booking.startTime,
      endTime: booking.endTime,
      totalPricePKR: booking.totalPricePKR,
      // Rs taken off with reward points (single bookings)
      rewardDiscountPKR: booking.rewardDiscountPKR,

      bookingType: booking.bookingType,
      splitStatus: booking.splitStatus,
      invitationExpiresAt: booking.invitationExpiresAt,
      paymentExpiresAt: booking.paymentExpiresAt,
      holdExpiresAt,

      isCreator,
      currentParticipant: currentParticipant
        ? {
            userId: currentParticipant.userId,
            amountPKR: currentParticipant.amountPKR,
            invitationStatus: currentParticipant.invitationStatus,
            paymentStatus: currentParticipant.paymentStatus,
            paidAt: currentParticipant.paidAt,
            rewardDiscountPKR: currentParticipant.rewardDiscountPKR,
          }
        : null,

      participants: booking.participants.map((participant) => ({
        userId: participant.userId,
        name: participant.user.name,
        isCreator: participant.isCreator,
        amountPKR: participant.amountPKR,
        invitationStatus: participant.invitationStatus,
        paymentStatus: participant.paymentStatus,
        paidAt: participant.paidAt,
      })),

      courtName: booking.court.courtName,
      sport: booking.court.sport,
      venueName: booking.court.venue.venueName,
      venueId: booking.court.venue.id,
      address: `${booking.court.venue.address}, ${booking.court.venue.city}`,

      isHoldExpired:
        booking.status === 'PENDING' &&
        holdExpiresAt !== null &&
        holdExpiresAt <= now,
    };
  }

  // ---------- 6. Confirm an ordinary single booking ----------

  // usePoints: take the allowed reward-points discount off the price.
  async confirmBooking(
    userId: string,
    bookingId: string,
    options: { usePoints?: boolean } = {},
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException();
    }

    if (booking.bookingType === 'SPLIT') {
      throw new BadRequestException(
        'Split bookings must be completed through the split payment process.',
      );
    }

    if (booking.status === 'CONFIRMED') {
      return this.getBooking(userId, bookingId);
    }

    if (booking.status === 'CANCELLED') {
      throw new BadRequestException('Booking was cancelled');
    }

    const age = Date.now() - booking.createdAt.getTime();

    if (age >= HOLD_MINUTES * 60 * 1000) {
      throw new BadRequestException(
        'Your hold expired. Please pick the slot again.',
      );
    }

    // Payment, points used and points earned succeed or fail together.
    const reward = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'PENDING',
          bookingType: 'SINGLE',
          createdAt: {
            gt: new Date(Date.now() - HOLD_MINUTES * 60 * 1000),
          },
        },
        data: {
          status: 'CONFIRMED',
        },
      });

      if (updated.count === 0) {
        throw new BadRequestException(
          'Your booking hold has expired or is no longer active.',
        );
      }

      if (options.usePoints === true) {
        const discount = await this.rewards.redeemForPayment(tx, {
          userId,
          pricePKR: booking.totalPricePKR,
          ref: { bookingId },
          reason: 'Discount on court booking',
        });

        await tx.booking.update({
          where: { id: bookingId },
          data: { rewardDiscountPKR: discount },
        });
      }

      return this.rewards.awardForPaidBooking(tx, {
        userId,
        ref: { bookingId },
        kind: 'COURT',
        reason: 'Court booking',
      });
    }, TX_OPTIONS);

    return {
      ...(await this.getBooking(userId, bookingId)),
      reward,
    };
  }

  // ---------- 6b. All bookings of the logged-in player (account page) ----------

  // Mine as the booker, plus split bookings where I accepted the invitation.
  async getMyBookings(userId: string) {
    const bookings = await this.prisma.booking.findMany({
      where: {
        OR: [
          { userId },
          {
            bookingType: 'SPLIT',
            participants: {
              some: { userId, invitationStatus: 'ACCEPTED' },
            },
          },
        ],
      },
      orderBy: [{ bookingDate: 'desc' }, { startTime: 'desc' }],
      take: 200,
      include: {
        court: {
          select: {
            courtName: true,
            sport: true,
            venue: { select: { id: true, venueName: true, city: true } },
          },
        },
        participants: {
          where: { userId },
          select: {
            amountPKR: true,
            paymentStatus: true,
            rewardDiscountPKR: true,
            isCreator: true,
          },
        },
      },
    });

    const now = new Date();

    return {
      bookings: bookings.map((b) => {
        const isSplit = b.bookingType === 'SPLIT';
        const me = b.participants[0] ?? null;
        const isHoldExpired =
          b.status === 'PENDING' &&
          (isSplit
            ? b.paymentExpiresAt !== null && b.paymentExpiresAt <= now
            : b.createdAt.getTime() <= now.getTime() - HOLD_MINUTES * 60 * 1000);

        return {
          id: b.id,
          status: b.status,
          bookingType: b.bookingType,
          splitStatus: b.splitStatus,
          isHoldExpired,
          bookingDate: b.bookingDate,
          startTime: b.startTime,
          endTime: b.endTime,
          venueId: b.court.venue.id,
          venueName: b.court.venue.venueName,
          city: b.court.venue.city,
          courtName: b.court.courtName,
          sport: b.court.sport,
          // what I pay: my share in a split booking, otherwise the full price
          amountPKR: isSplit ? (me?.amountPKR ?? b.totalPricePKR) : b.totalPricePKR,
          rewardDiscountPKR: isSplit ? (me?.rewardDiscountPKR ?? 0) : b.rewardDiscountPKR,
          myShareStatus: isSplit ? (me?.paymentStatus ?? null) : null,
          isCreator: b.userId === userId,
        };
      }),
    };
  }

  // ---------- 7. Get all active holds for the logged-in player ----------

  async getHeldBookings(userId: string) {
    const now = new Date();

    const singleHoldCutoff = new Date(
      now.getTime() - HOLD_MINUTES * 60 * 1000,
    );

    const bookings = await this.prisma.booking.findMany({
      where: {
        status: 'PENDING',
        OR: [
          {
            userId,
          },
          {
            participants: {
              some: {
                userId,
              },
            },
          },
        ],
        AND: [
          {
            OR: [
              {
                bookingType: 'SINGLE',
                createdAt: {
                  gt: singleHoldCutoff,
                },
              },
              {
                bookingType: 'SPLIT',
                splitStatus: 'INVITING',
                invitationExpiresAt: {
                  gt: now,
                },
              },
              {
                bookingType: 'SPLIT',
                splitStatus: 'READY_FOR_PAYMENT',
                paymentExpiresAt: {
                  gt: now,
                },
              },
            ],
          },
        ],
      },
      include: {
        court: {
          include: {
            venue: {
              select: {
                id: true,
                venueName: true,
                address: true,
                city: true,
              },
            },
          },
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      bookings: bookings.map((booking) => {
        const ownParticipant = booking.participants.find(
          (participant) => participant.userId === userId,
        );

        const holdExpiresAt =
          booking.bookingType === 'SINGLE'
            ? new Date(
                booking.createdAt.getTime() +
                  HOLD_MINUTES * 60 * 1000,
              )
            : booking.splitStatus === 'INVITING'
              ? booking.invitationExpiresAt
              : booking.paymentExpiresAt;

        return {
          id: booking.id,
          bookingDate: booking.bookingDate,
          startTime: booking.startTime,
          endTime: booking.endTime,
          totalPricePKR: booking.totalPricePKR,
          createdAt: booking.createdAt,

          bookingType: booking.bookingType,
          splitStatus: booking.splitStatus,
          invitationExpiresAt: booking.invitationExpiresAt,
          paymentExpiresAt: booking.paymentExpiresAt,
          holdExpiresAt,

          isCreator: booking.userId === userId,
          currentParticipant: ownParticipant
            ? {
                amountPKR: ownParticipant.amountPKR,
                invitationStatus: ownParticipant.invitationStatus,
                paymentStatus: ownParticipant.paymentStatus,
              }
            : null,

          participants: booking.participants.map((participant) => ({
            userId: participant.userId,
            name: participant.user.name,
            isCreator: participant.isCreator,
            amountPKR: participant.amountPKR,
            invitationStatus: participant.invitationStatus,
            paymentStatus: participant.paymentStatus,
          })),

          courtName: booking.court.courtName,
          sport: booking.court.sport,
          venueName: booking.court.venue.venueName,
          venueId: booking.court.venue.id,
          address: `${booking.court.venue.address}, ${booking.court.venue.city}`,
        };
      }),
    };
  }

  // ---------- 8. Create split booking and send invitations ----------

  async createSplitBooking(
    userId: string,
    body: {
      courtId: string;
      date: string;
      startTime: string;
      invitedUserIds: string[];
    },
  ) {
    const { courtId, date, startTime } = body;

    const invitedUserIds = [
      ...new Set(body.invitedUserIds || []),
    ];

    if (invitedUserIds.length === 0) {
      throw new BadRequestException(
        'Please select at least one friend.',
      );
    }

    if (invitedUserIds.includes(userId)) {
      throw new BadRequestException('You cannot invite yourself.');
    }

    const selectedDate = this.validateBookingDate(date);
    const day: WeekDay = DAYS[selectedDate.getUTCDay()];

    const friendships = await this.prisma.friend.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          {
            senderId: userId,
            receiverId: { in: invitedUserIds },
          },
          {
            receiverId: userId,
            senderId: { in: invitedUserIds },
          },
        ],
      },
      select: {
        senderId: true,
        receiverId: true,
      },
    });

    const acceptedFriendIds = new Set(
      friendships.map((friendship) =>
        friendship.senderId === userId
          ? friendship.receiverId
          : friendship.senderId,
      ),
    );

    const invalidFriends = invitedUserIds.filter(
      (id) => !acceptedFriendIds.has(id),
    );

    if (invalidFriends.length > 0) {
      throw new BadRequestException(
        'One or more selected players are not your accepted friends.',
      );
    }

    const now = new Date();

    const invitationExpiresAt = new Date(
      now.getTime() +
        SPLIT_INVITATION_MINUTES * 60 * 1000,
    );

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const court = await tx.court.findFirst({
            where: {
              id: courtId,
              isActive: true,
              venue: {
                status: 'APPROVED',
                isActive: true,
              },
            },
          });

          if (!court) {
            throw new NotFoundException('Court not found');
          }

          const slot = await tx.courtAvailability.findFirst({
            where: {
              courtId,
              dayOfWeek: day,
              startTime,
              isActive: true,
            },
          });

          if (!slot) {
            throw new BadRequestException(
              'That slot is not available for this court and day.',
            );
          }

          const currentTime = new Date();

          const existingBooking =
            await tx.booking.findFirst({
              where: {
                courtId,
                bookingDate: date,
                startTime: slot.startTime,
                endTime: slot.endTime,
                ...this.getActiveBookingCondition(currentTime),
              },
            });

          if (existingBooking) {
            throw new ConflictException(
              'That slot was just taken. Please select another slot.',
            );
          }

          // Check whether this slot overlaps a tournament reservation.
          const tournamentWindows = await this.getTournamentWindows(
            tx,
            courtId,
            selectedDate,
          );

          if (
            this.isSlotInTournament(
              slot.startTime,
              slot.endTime,
              tournamentWindows,
            )
          ) {
            throw new ConflictException(
              'This slot is reserved for a tournament. Please select another slot.',
            );
          }

          const participantCount = invitedUserIds.length + 1;

          const baseShare = Math.floor(
            court.pricePerSlotPKR / participantCount,
          );

          const creatorShare =
            court.pricePerSlotPKR -
            baseShare * invitedUserIds.length;

          const booking = await tx.booking.create({
            data: {
              userId,
              courtId,
              bookingDate: date,
              startTime: slot.startTime,
              endTime: slot.endTime,
              totalPricePKR: court.pricePerSlotPKR,
              status: 'PENDING',

              bookingType: 'SPLIT',
              splitStatus: 'INVITING',
              invitationExpiresAt,
              paymentExpiresAt: null,

              participants: {
                create: [
                  {
                    userId,
                    isCreator: true,
                    invitationStatus: 'ACCEPTED',
                    amountPKR: creatorShare,
                    paymentStatus: 'PENDING',
                  },
                  ...invitedUserIds.map((invitedUserId) => ({
                    userId: invitedUserId,
                    isCreator: false,
                    invitationStatus: 'PENDING' as const,
                    amountPKR: baseShare,
                    paymentStatus: 'PENDING' as const,
                  })),
                ],
              },
            },
            include: {
              participants: true,
            },
          });

          return {
            message: 'Split booking invitations sent successfully.',
            booking,
            invitationExpiresAt,
          };
        },
        {
          isolationLevel: 'Serializable',
        },
      );
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'This slot is being booked by another player. Please try again.',
        );
      }

      throw error;
    }
  }

  // ---------- 9. Check and expire a split booking ----------

  private async expireSplitBooking(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking || booking.status !== 'PENDING') {
      return;
    }

    const now = new Date();

    const invitationExpired =
      booking.bookingType === 'SPLIT' &&
      booking.splitStatus === 'INVITING' &&
      booking.invitationExpiresAt !== null &&
      booking.invitationExpiresAt <= now;

    const paymentExpired =
      booking.bookingType === 'SPLIT' &&
      booking.splitStatus === 'READY_FOR_PAYMENT' &&
      booking.paymentExpiresAt !== null &&
      booking.paymentExpiresAt <= now;

    if (!invitationExpired && !paymentExpired) {
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      const cancelled = await tx.booking.updateMany({
        where: {
          id: bookingId,
          status: 'PENDING',
        },
        data: {
          status: 'CANCELLED',
        },
      });

      await tx.bookingParticipant.updateMany({
        where: {
          bookingId,
          invitationStatus: 'PENDING',
        },
        data: {
          invitationStatus: 'EXPIRED',
        },
      });

      // Players who already paid their share get their used points back.
      if (cancelled.count > 0 && paymentExpired) {
        await this.rewards.reverseForCancelledBooking(tx, { bookingId });
      }
    }, TX_OPTIONS);
  }

  // ---------- 10. Get invitations received by a player ----------

  async getSplitInvitations(userId: string) {
    const pending = await this.prisma.bookingParticipant.findMany({
      where: {
        userId,
        invitationStatus: 'PENDING',
        booking: {
          status: 'PENDING',
          bookingType: 'SPLIT',
          splitStatus: 'INVITING',
        },
      },
      select: {
        bookingId: true,
      },
    });

    for (const item of pending) {
      await this.expireSplitBooking(item.bookingId);
    }

    const invitations =
      await this.prisma.bookingParticipant.findMany({
        where: {
          userId,
          invitationStatus: 'PENDING',
          booking: {
            status: 'PENDING',
            bookingType: 'SPLIT',
            splitStatus: 'INVITING',
            invitationExpiresAt: {
              gt: new Date(),
            },
          },
        },
        include: {
          booking: {
            include: {
              court: {
                include: {
                  venue: {
                    select: {
                      venueName: true,
                      address: true,
                      city: true,
                    },
                  },
                },
              },
              user: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

    return {
      invitations: invitations.map((participant) => ({
        bookingId: participant.bookingId,
        amountPKR: participant.amountPKR,
        invitationExpiresAt:
          participant.booking.invitationExpiresAt,
        creatorName: participant.booking.user.name,
        bookingDate: participant.booking.bookingDate,
        startTime: participant.booking.startTime,
        endTime: participant.booking.endTime,
        courtName: participant.booking.court.courtName,
        venueName: participant.booking.court.venue.venueName,
        address: participant.booking.court.venue.address,
        city: participant.booking.court.venue.city,
      })),
    };
  }

  // ---------- 11. Accept invitation ----------

  async acceptSplitInvitation(
    userId: string,
    bookingId: string,
  ) {
    await this.expireSplitBooking(bookingId);

    return this.prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
        });

        if (
          !booking ||
          booking.status !== 'PENDING' ||
          booking.bookingType !== 'SPLIT' ||
          booking.splitStatus !== 'INVITING'
        ) {
          throw new BadRequestException(
            'This split invitation is no longer active.',
          );
        }

        if (
          !booking.invitationExpiresAt ||
          booking.invitationExpiresAt <= new Date()
        ) {
          throw new BadRequestException(
            'The invitation period has expired.',
          );
        }

        const participant =
          await tx.bookingParticipant.findUnique({
            where: {
              bookingId_userId: {
                bookingId,
                userId,
              },
            },
          });

        if (!participant || participant.isCreator) {
          throw new ForbiddenException(
            'You are not invited to this booking.',
          );
        }

        if (participant.invitationStatus !== 'PENDING') {
          throw new BadRequestException(
            'You have already responded to this invitation.',
          );
        }

        await tx.bookingParticipant.update({
          where: { id: participant.id },
          data: {
            invitationStatus: 'ACCEPTED',
          },
        });

        const pendingCount =
          await tx.bookingParticipant.count({
            where: {
              bookingId,
              invitationStatus: 'PENDING',
            },
          });

        if (pendingCount === 0) {
          const paymentExpiresAt = new Date(
            Date.now() +
              SPLIT_PAYMENT_MINUTES * 60 * 1000,
          );

          await tx.booking.update({
            where: { id: bookingId },
            data: {
              splitStatus: 'READY_FOR_PAYMENT',
              paymentExpiresAt,
            },
          });

          return {
            message:
              'Everyone accepted. The 20-minute payment period has started.',
            splitStatus: 'READY_FOR_PAYMENT',
            paymentExpiresAt,
          };
        }

        return {
          message: 'Invitation accepted successfully.',
          splitStatus: 'INVITING',
          pendingInvitations: pendingCount,
        };
      },
      {
        isolationLevel: 'Serializable',
      },
    );
  }

  // ---------- 12. Decline invitation and cancel entire booking ----------

  async declineSplitInvitation(
    userId: string,
    bookingId: string,
  ) {
    await this.expireSplitBooking(bookingId);

    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
      });

      if (
        !booking ||
        booking.status !== 'PENDING' ||
        booking.bookingType !== 'SPLIT' ||
        booking.splitStatus !== 'INVITING'
      ) {
        throw new BadRequestException(
          'This split invitation is no longer active.',
        );
      }

      const participant =
        await tx.bookingParticipant.findUnique({
          where: {
            bookingId_userId: {
              bookingId,
              userId,
            },
          },
        });

      if (!participant || participant.isCreator) {
        throw new ForbiddenException(
          'You are not invited to this booking.',
        );
      }

      if (participant.invitationStatus !== 'PENDING') {
        throw new BadRequestException(
          'You have already responded to this invitation.',
        );
      }

      await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'CANCELLED',
        },
      });

      // Mark the person who declined as DECLINED.
      await tx.bookingParticipant.update({
        where: { id: participant.id },
        data: {
          invitationStatus: 'DECLINED',
        },
      });

      // Other unanswered invitations are cancelled.
      await tx.bookingParticipant.updateMany({
        where: {
          bookingId,
          invitationStatus: 'PENDING',
        },
        data: {
          invitationStatus: 'CANCELLED',
        },
      });

      return {
        message:
          'You declined the invitation. The entire split booking has been cancelled.',
      };
    });
  }

  // ---------- 12b. Creator withdraws a split booking ----------

  // Only while invitations are still pending (nobody has paid anything yet).
  // Frees the slot by cancelling the booking.
  async withdrawSplitBooking(userId: string, bookingId: string) {
    const result = await this.prisma.booking.updateMany({
      where: {
        id: bookingId,
        userId, // only the creator can withdraw
        status: 'PENDING',
        bookingType: 'SPLIT',
        splitStatus: 'INVITING',
      },
      data: { status: 'CANCELLED' },
    });

    if (result.count === 0) {
      throw new BadRequestException(
        'This booking can no longer be withdrawn. It is already ready for payment, confirmed or cancelled.',
      );
    }

    return { message: 'Request withdrawn. The slot is free again.' };
  }

  // ---------- 13. Confirm individual participant payment ----------

  // usePoints: take the allowed reward-points discount off this share.
  async confirmSplitPayment(
    userId: string,
    bookingId: string,
    options: { usePoints?: boolean } = {},
  ) {
    await this.expireSplitBooking(bookingId);

    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
      });

      if (
        !booking ||
        booking.status !== 'PENDING' ||
        booking.bookingType !== 'SPLIT' ||
        booking.splitStatus !== 'READY_FOR_PAYMENT'
      ) {
        throw new BadRequestException(
          'This booking is not ready for split payment.',
        );
      }

      if (
        !booking.paymentExpiresAt ||
        booking.paymentExpiresAt <= new Date()
      ) {
        throw new BadRequestException(
          'The 20-minute payment period has expired.',
        );
      }

      const participant =
        await tx.bookingParticipant.findUnique({
          where: {
            bookingId_userId: {
              bookingId,
              userId,
            },
          },
        });

      if (
        !participant ||
        participant.invitationStatus !== 'ACCEPTED'
      ) {
        throw new ForbiddenException(
          'You are not an accepted participant in this booking.',
        );
      }

      if (participant.paymentStatus === 'PAID') {
        return {
          message: 'Your share has already been recorded as paid.',
        };
      }

      // Conditional: two clicks cannot both record the payment.
      const paid = await tx.bookingParticipant.updateMany({
        where: { id: participant.id, paymentStatus: 'PENDING' },
        data: {
          paymentStatus: 'PAID',
          paidAt: new Date(),
        },
      });

      if (paid.count === 0) {
        return {
          message: 'Your share has already been recorded as paid.',
        };
      }

      if (options.usePoints === true) {
        const discount = await this.rewards.redeemForPayment(tx, {
          userId,
          pricePKR: participant.amountPKR,
          ref: { bookingId },
          reason: 'Discount on split booking share',
        });

        await tx.bookingParticipant.update({
          where: { id: participant.id },
          data: { rewardDiscountPKR: discount },
        });
      }

      const unpaidCount =
        await tx.bookingParticipant.count({
          where: {
            bookingId,
            invitationStatus: 'ACCEPTED',
            paymentStatus: 'PENDING',
          },
        });

      if (unpaidCount === 0) {
        const confirmed = await tx.booking.updateMany({
          where: {
            id: bookingId,
            status: 'PENDING',
            bookingType: 'SPLIT',
            splitStatus: 'READY_FOR_PAYMENT',
          },
          data: {
            status: 'CONFIRMED',
          },
        });

        // Every player who paid a share earns points for this booking.
        let reward: Awaited<
          ReturnType<RewardsService['awardForPaidBooking']>
        > = null;

        if (confirmed.count > 0) {
          const payers = await tx.bookingParticipant.findMany({
            where: { bookingId, paymentStatus: 'PAID' },
            select: { userId: true },
          });

          for (const payer of payers) {
            const result = await this.rewards.awardForPaidBooking(tx, {
              userId: payer.userId,
              ref: { bookingId },
              kind: 'COURT',
              reason: 'Split court booking',
            });

            if (payer.userId === userId) reward = result;
          }
        }

        return {
          message: 'Everyone has paid. Booking confirmed.',
          status: 'CONFIRMED',
          reward,
        };
      }

      return {
        message: 'Your share has been recorded.',
        remainingPayments: unpaidCount,
      };
    }, TX_OPTIONS);
  }
}