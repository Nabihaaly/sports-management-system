import { Prisma, TournamentPackageStatus } from '@prisma/client';

// Shared court-reservation rules used by normal bookings and tournaments.
// Keeping them in one place means a court slot is "taken" by the same rules
// everywhere: player bookings, split bookings, tournament packages and
// tournament counter-offers.

export const HOLD_MINUTES = 10;
export const TOURNAMENT_PAYMENT_MINUTES = 60;
export const TIME_ZONE = 'Asia/Karachi';

const MINUTES_IN_DAY = 24 * 60;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type TimeWindow = {
  start: number;
  end: number;
};

// Converts "9:00", "09:00", "09:00:00", "9:00 AM", "09:00 pm" to minutes.
export function toMinutes(time: string | null | undefined): number | null {
  const match = /^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?\s*$/i.exec(
    time || '',
  );

  if (!match) {
    return null;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();

  if (period) {
    if (hours === 12) hours = 0;
    if (period === 'PM') hours += 12;
  }

  if (hours > 24 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

// Returns a [start, end) window in minutes.
// An end time of "00:00" (or earlier than the start) means midnight.
export function toWindow(
  startTime: string,
  endTime: string,
): TimeWindow | null {
  const start = toMinutes(startTime);
  let end = toMinutes(endTime);

  if (start === null || end === null) {
    return null;
  }

  if (end <= start) {
    end += MINUTES_IN_DAY;
  }

  return { start, end };
}

export function windowsOverlap(a: TimeWindow, b: TimeWindow) {
  return a.start < b.end && a.end > b.start;
}

// Today's date (YYYY-MM-DD) in Pakistan time.
export function todayInPakistan(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const get = (type: string) => parts.find((part) => part.type === type)!.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

// A normal booking blocks its slot while it is confirmed, or while its
// payment hold / split invitation / split payment window is still open.
export function activeBookingCondition(now: Date) {
  const singleHoldCutoff = new Date(now.getTime() - HOLD_MINUTES * 60 * 1000);

  return {
    OR: [
      {
        status: 'CONFIRMED' as const,
      },
      {
        status: 'PENDING' as const,
        OR: [
          {
            bookingType: 'SINGLE' as const,
            createdAt: {
              gt: singleHoldCutoff,
            },
          },
          {
            bookingType: 'SPLIT' as const,
            splitStatus: 'INVITING' as const,
            invitationExpiresAt: {
              gt: now,
            },
          },
          {
            bookingType: 'SPLIT' as const,
            splitStatus: 'READY_FOR_PAYMENT' as const,
            paymentExpiresAt: {
              gt: now,
            },
          },
        ],
      },
    ],
  };
}

export type TournamentReservation = TimeWindow & {
  courtId: string;
  tournamentPackageId: string;
  title: string;
  startTime: string;
  endTime: string;
};

type TournamentDb = Pick<Prisma.TransactionClient, 'tournamentPackageCourt'>;

// Loads every tournament window that reserves the given courts on a date.
//
// - AVAILABLE packages reserve their listed time.
// - LOCKED packages (offer accepted, awaiting payment) reserve their listed
//   time and the agreed time of the unpaid booking.
// - BOOKED packages reserve the agreed time of the paid booking
//   (or the listed time for packages booked without an agreed time).
// - CANCELLED packages reserve nothing.
export async function getTournamentReservations(
  db: TournamentDb,
  courtIds: string[],
  selectedDate: Date,
  options: { excludePackageId?: string; now?: Date } = {},
): Promise<TournamentReservation[]> {
  const now = options.now ?? new Date();
  const dayStart = selectedDate;
  const dayEnd = new Date(selectedDate.getTime() + ONE_DAY_MS);

  const records = await db.tournamentPackageCourt.findMany({
    where: {
      courtId: { in: courtIds },
      tournamentPackage: {
        ...(options.excludePackageId
          ? { id: { not: options.excludePackageId } }
          : {}),
        tournamentDate: {
          gte: dayStart,
          lt: dayEnd,
        },
        status: {
          in: [
            TournamentPackageStatus.AVAILABLE,
            TournamentPackageStatus.LOCKED,
            TournamentPackageStatus.BOOKED,
          ],
        },
      },
    },
    select: {
      courtId: true,
      tournamentPackage: {
        select: {
          id: true,
          title: true,
          status: true,
          startTime: true,
          endTime: true,
          bookings: {
            where: {
              OR: [
                { status: 'CONFIRMED' },
                {
                  status: 'PENDING_PAYMENT',
                  paymentExpiresAt: { gt: now },
                },
              ],
            },
            select: {
              status: true,
              startTime: true,
              endTime: true,
            },
          },
        },
      },
    },
  });

  const reservations: TournamentReservation[] = [];

  for (const record of records) {
    const pkg = record.tournamentPackage;
    const times: { startTime: string; endTime: string }[] = [];

    const agreed = pkg.bookings
      .filter((booking) => booking.startTime && booking.endTime)
      .map((booking) => ({
        status: booking.status,
        startTime: booking.startTime as string,
        endTime: booking.endTime as string,
      }));

    const confirmed = agreed.filter((booking) => booking.status === 'CONFIRMED');

    if (pkg.status === TournamentPackageStatus.BOOKED && confirmed.length > 0) {
      times.push(...confirmed);
    } else {
      times.push({ startTime: pkg.startTime, endTime: pkg.endTime });
      times.push(...agreed);
    }

    for (const time of times) {
      // A badly formatted time would otherwise block nothing,
      // so block the whole day to stay safe.
      const window = toWindow(time.startTime, time.endTime) ?? {
        start: 0,
        end: MINUTES_IN_DAY,
      };

      reservations.push({
        ...window,
        courtId: record.courtId,
        tournamentPackageId: pkg.id,
        title: pkg.title,
        startTime: time.startTime,
        endTime: time.endTime,
      });
    }
  }

  return reservations;
}

export type BookingConflict = {
  id: string;
  courtId: string;
  courtName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: string;
  bookingType: string;
  playerName: string;
};

export type CourtConflicts = {
  bookings: BookingConflict[];
  tournaments: TournamentReservation[];
};

type ConflictDb = Pick<
  Prisma.TransactionClient,
  'booking' | 'tournamentPackageCourt'
>;

// Finds everything that already occupies any of the given courts during
// [startTime, endTime) on the given date: active normal bookings and
// other tournament reservations.
export async function findCourtConflicts(
  db: ConflictDb,
  params: {
    courtIds: string[];
    date: string; // YYYY-MM-DD
    startTime: string;
    endTime: string;
    excludePackageId?: string;
    now?: Date;
  },
): Promise<CourtConflicts> {
  const now = params.now ?? new Date();
  const requested = toWindow(params.startTime, params.endTime);

  if (!requested || params.courtIds.length === 0) {
    return { bookings: [], tournaments: [] };
  }

  const bookings = await db.booking.findMany({
    where: {
      courtId: { in: params.courtIds },
      bookingDate: params.date,
      ...activeBookingCondition(now),
    },
    select: {
      id: true,
      courtId: true,
      bookingDate: true,
      startTime: true,
      endTime: true,
      status: true,
      bookingType: true,
      court: { select: { courtName: true } },
      user: { select: { name: true } },
    },
    orderBy: { startTime: 'asc' },
  });

  const bookingConflicts = bookings
    .filter((booking) => {
      const window = toWindow(booking.startTime, booking.endTime);
      // Unreadable booking times are treated as conflicting, to stay safe.
      return !window || windowsOverlap(window, requested);
    })
    .map((booking) => ({
      id: booking.id,
      courtId: booking.courtId,
      courtName: booking.court.courtName,
      bookingDate: booking.bookingDate,
      startTime: booking.startTime,
      endTime: booking.endTime,
      status: booking.status,
      bookingType: booking.bookingType,
      playerName: booking.user.name,
    }));

  const tournaments = (
    await getTournamentReservations(
      db,
      params.courtIds,
      new Date(`${params.date}T00:00:00.000Z`),
      { excludePackageId: params.excludePackageId, now },
    )
  ).filter((reservation) => windowsOverlap(reservation, requested));

  return { bookings: bookingConflicts, tournaments };
}
