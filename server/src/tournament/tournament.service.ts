import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service";

import { Prisma, TournamentPackageStatus } from "@prisma/client";

import {
  TOURNAMENT_PAYMENT_MINUTES,
  findCourtConflicts,
  todayInPakistan,
} from "../common/court-reservations";
import { TX_OPTIONS } from "../common/transaction-options";
import { RewardsService } from "../rewards/rewards.service";

interface CreateTournamentDto {
  venueId: string;
  title: string;
  description?: string;
  rules: string;
  tournamentDate: string;
  startTime: string;
  endTime: string;
  courtIds: string[];
  pricePKR: number;
  refereeIncluded?: boolean;
  drinksIncluded?: boolean;
  equipmentIncluded?: boolean;
}

interface CreateTournamentCounterOfferDto {
  proposedPricePKR: number;
  proposedStartTime: string;
  proposedEndTime: string;
  message?: string;
}

@Injectable()
export class TournamentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rewards: RewardsService,
  ) {}

  // Get all venues and courts belonging to the logged-in owner
  async getOwnerVenues(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        venueOwnerPersonal: {
          select: {
            venues: {
              select: {
                id: true,
                venueName: true,
                // Loaded in the same query (one DB connection)
                courts: {
                  select: {
                    id: true,
                    courtName: true,
                    sport: true,
                  },
                  orderBy: {
                    createdAt: "asc",
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user?.venueOwnerPersonal) {
      throw new NotFoundException(
        "No venue owner profile found."
      );
    }

    return {
      venues: user.venueOwnerPersonal.venues,
    };
  }

  // Check that a venue belongs to the logged-in owner
  private async checkVenueOwnership(
    userId: string,
    venueId: string
  ) {
    const owner = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        venueOwnerPersonal: {
          select: {
            venues: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    if (!owner?.venueOwnerPersonal) {
      throw new ForbiddenException(
        "You do not have a venue owner profile."
      );
    }

    const ownedVenueIds =
      owner.venueOwnerPersonal.venues.map(
        (venue) => venue.id
      );

    if (!ownedVenueIds.includes(venueId)) {
      throw new ForbiddenException(
        "You are not authorized to manage this venue."
      );
    }
  }

  // Validate tournament form data
  private validateTournamentData(data: CreateTournamentDto) {
    const {
      venueId,
      title,
      rules,
      tournamentDate,
      startTime,
      endTime,
      courtIds,
      pricePKR,
    } = data;

    if (
      !venueId ||
      !title?.trim() ||
      !rules?.trim() ||
      !tournamentDate ||
      !startTime ||
      !endTime
    ) {
      throw new BadRequestException(
        "Please provide all required tournament information."
      );
    }

    if (
      !Array.isArray(courtIds) ||
      courtIds.length === 0
    ) {
      throw new BadRequestException(
        "Please select at least one court."
      );
    }

    if (
      new Set(courtIds).size !== courtIds.length
    ) {
      throw new BadRequestException(
        "Duplicate courts are not allowed."
      );
    }

    if (
      !Number.isInteger(Number(pricePKR)) ||
      Number(pricePKR) <= 0
    ) {
      throw new BadRequestException(
        "Please provide a valid tournament price."
      );
    }

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (
      !timePattern.test(startTime) ||
      !timePattern.test(endTime) ||
      endTime <= startTime
    ) {
      throw new BadRequestException(
        "Please provide a valid start and end time."
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tournamentDate)) {
      throw new BadRequestException(
        "Invalid tournament date."
      );
    }

    const date = new Date(
      `${tournamentDate}T00:00:00.000Z`
    );

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== tournamentDate
    ) {
      throw new BadRequestException(
        "Invalid tournament date."
      );
    }

    return date;
  }

  // Check that selected courts belong to the selected venue
  private async validateVenueCourts(
    venueId: string,
    courtIds: string[]
  ) {
    const courts = await this.prisma.court.findMany({
      where: {
        id: {
          in: courtIds,
        },
        venueId,
      },
      select: {
        id: true,
      },
    });

    if (courts.length !== courtIds.length) {
      throw new BadRequestException(
        "One or more selected courts do not belong to this venue."
      );
    }
  }

  // Create tournament package
  async createTournamentPackage(
    userId: string,
    data: CreateTournamentDto
  ) {
    const {
      venueId,
      title,
      description,
      rules,
      tournamentDate,
      startTime,
      endTime,
      courtIds,
      pricePKR,
      refereeIncluded,
      drinksIncluded,
      equipmentIncluded,
    } = data;

    const date = this.validateTournamentData(data);

    await this.checkVenueOwnership(userId, venueId);

    await this.validateVenueCourts(venueId, courtIds);

    const tournamentPackage = await this.prisma.$transaction(
      async (tx) => {
        // Check normal bookings and other tournaments on these courts
        await this.assertCourtsFree(tx, {
          courtIds,
          date: tournamentDate,
          startTime,
          endTime,
        });

        // Save tournament package
        const createdPackage =
          await tx.tournamentPackage.create({
            data: {
              venueId,
              title: title.trim(),
              description: description?.trim() || "",
              rules: rules.trim(),
              tournamentDate: date,
              startTime,
              endTime,
              courtCount: courtIds.length,
              pricePKR: Number(pricePKR),
              refereeIncluded: refereeIncluded ?? false,
              drinksIncluded: drinksIncluded ?? false,
              equipmentIncluded: equipmentIncluded ?? false,
              status: TournamentPackageStatus.AVAILABLE,
            },
          });

        // Save selected courts
        await tx.tournamentPackageCourt.createMany({
          data: courtIds.map((courtId) => ({
            tournamentPackageId: createdPackage.id,
            courtId,
          })),
        });

        return createdPackage;
      },
      TX_OPTIONS
    );

    return {
      message: "Tournament package created successfully.",
      tournamentPackage,
    };
  }

  // Get all tournament packages belonging to this owner
  async getOwnerTournamentPackages(userId: string) {
    await this.expireOverduePayments();

    const owner = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        venueOwnerPersonal: {
          select: {
            venues: {
              select: {
                id: true,
                venueName: true,
              },
            },
          },
        },
      },
    });

    if (!owner?.venueOwnerPersonal) {
      throw new ForbiddenException(
        "You do not have a venue owner profile."
      );
    }

    const venues = owner.venueOwnerPersonal.venues;

    const venueIds = venues.map((venue) => venue.id);

    if (venueIds.length === 0) {
      return {
        tournamentPackages: [],
      };
    }

    const venueNames = new Map(
      venues.map((venue) => [
        venue.id,
        venue.venueName,
      ])
    );

    const packages =
      await this.prisma.tournamentPackage.findMany({
        where: {
          venueId: {
            in: venueIds,
          },
        },
        orderBy: [
          {
            tournamentDate: "desc",
          },
        ],
        include: {
          // Courts in the same query instead of one query per package
          courts: {
            select: {
              courtId: true,
            },
          },
          _count: {
            select: {
              counterOffers: {
                where: { status: "PENDING" },
              },
            },
          },
        },
      });

    const tournamentPackages = packages.map((item) => {
      const { _count, courts, ...rest } = item;

      return {
        ...rest,
        pendingOfferCount: _count.counterOffers,
        venueName: venueNames.get(item.venueId) || "",
        tournamentDate: item.tournamentDate
          .toISOString()
          .slice(0, 10),
        courtIds: courts.map((court) => court.courtId),
      };
    });

    return {
      tournamentPackages,
    };
  }

  // Get one tournament package for editing
  async getOwnerTournamentPackage(
    userId: string,
    packageId: string
  ) {
    const tournamentPackage =
      await this.prisma.tournamentPackage.findUnique({
        where: {
          id: packageId,
        },
      });

    if (!tournamentPackage) {
      throw new NotFoundException(
        "Tournament package not found."
      );
    }

    await this.checkVenueOwnership(
      userId,
      tournamentPackage.venueId
    );

    const courtRecords =
      await this.prisma.tournamentPackageCourt.findMany({
        where: {
          tournamentPackageId: packageId,
        },
        select: {
          courtId: true,
        },
      });

    return {
      tournamentPackage: {
        ...tournamentPackage,
        tournamentDate: tournamentPackage.tournamentDate
          .toISOString()
          .slice(0, 10),
        courtIds: courtRecords.map(
          (court) => court.courtId
        ),
      },
    };
  }

  // Update tournament package
  async updateTournamentPackage(
    userId: string,
    packageId: string,
    data: CreateTournamentDto
  ) {
    const {
      venueId,
      title,
      description,
      rules,
      tournamentDate,
      startTime,
      endTime,
      courtIds,
      pricePKR,
      refereeIncluded,
      drinksIncluded,
      equipmentIncluded,
    } = data;

    const date = this.validateTournamentData(data);

    const existingPackage =
      await this.prisma.tournamentPackage.findUnique({
        where: {
          id: packageId,
        },
      });

    if (!existingPackage) {
      throw new NotFoundException(
        "Tournament package not found."
      );
    }

    await this.checkVenueOwnership(
      userId,
      existingPackage.venueId
    );

    if (
      existingPackage.status !==
      TournamentPackageStatus.AVAILABLE
    ) {
      throw new BadRequestException(
        "This tournament package cannot be edited because it is already booked or unavailable."
      );
    }

    await this.checkVenueOwnership(userId, venueId);

    await this.validateVenueCourts(venueId, courtIds);

    const updatedPackage = await this.prisma.$transaction(
      async (tx) => {
        // Do not allow editing if a non-cancelled booking exists
        const existingTournamentBooking =
          await tx.tournamentBooking.findFirst({
            where: {
              tournamentPackageId: packageId,
              status: {
                not: "CANCELLED",
              },
            },
          });

        if (existingTournamentBooking) {
          throw new BadRequestException(
            "This package has already been booked and cannot be edited."
          );
        }

        // Check normal bookings and other tournaments, excluding this package
        await this.assertCourtsFree(tx, {
          courtIds,
          date: tournamentDate,
          startTime,
          endTime,
          excludePackageId: packageId,
        });

        // Update package details
        const result = await tx.tournamentPackage.update({
          where: {
            id: packageId,
          },
          data: {
            venueId,
            title: title.trim(),
            description: description?.trim() || "",
            rules: rules.trim(),
            tournamentDate: date,
            startTime,
            endTime,
            courtCount: courtIds.length,
            pricePKR: Number(pricePKR),
            refereeIncluded: refereeIncluded ?? false,
            drinksIncluded: drinksIncluded ?? false,
            equipmentIncluded: equipmentIncluded ?? false,
          },
        });

        // Remove previous court selections
        await tx.tournamentPackageCourt.deleteMany({
          where: {
            tournamentPackageId: packageId,
          },
        });

        // Save newly selected courts
        await tx.tournamentPackageCourt.createMany({
          data: courtIds.map((courtId) => ({
            tournamentPackageId: packageId,
            courtId,
          })),
        });

        return result;
      },
      TX_OPTIONS
    );

    return {
      message: "Tournament package updated successfully.",
      tournamentPackage: updatedPackage,
    };
  }


  // ==========================================
  // Shared helpers
  // ==========================================

  // Throws if any of the courts is already taken during the given time,
  // by an active normal booking or by another tournament.
  private async assertCourtsFree(
    tx: Prisma.TransactionClient,
    params: {
      courtIds: string[];
      date: string;
      startTime: string;
      endTime: string;
      excludePackageId?: string;
    },
  ) {
    const conflicts = await findCourtConflicts(tx, params);

    if (conflicts.bookings.length > 0) {
      throw new BadRequestException(
        "One or more selected courts already have a booking during this time."
      );
    }

    if (conflicts.tournaments.length > 0) {
      throw new BadRequestException(
        "One or more selected courts are already reserved for another tournament."
      );
    }
  }

  // UTC-midnight Date for today in Pakistan, comparable to tournamentDate.
  private todayDate() {
    return new Date(`${todayInPakistan()}T00:00:00.000Z`);
  }

  private isPastDate(date: Date) {
    return date.getTime() < this.todayDate().getTime();
  }

  private isSerializationError(error: unknown) {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "P2034"
    );
  }

  // Lazy expiration (same approach as normal booking holds):
  // any accepted offer whose 1-hour payment window has passed is expired
  // whenever tournament data is read. No background job is needed.
  //   booking  PENDING_PAYMENT -> CANCELLED
  //   offer    ACCEPTED        -> EXPIRED
  //   package  LOCKED          -> AVAILABLE
  async expireOverduePayments() {
    const now = new Date();

    const overdue = await this.prisma.tournamentBooking.findMany({
      where: {
        status: "PENDING_PAYMENT",
        paymentExpiresAt: {
          lte: now,
        },
      },
      select: {
        id: true,
        tournamentPackageId: true,
        counterOfferId: true,
      },
    });

    for (const booking of overdue) {
      await this.prisma.$transaction(async (tx) => {
        // Conditional update: only one request can expire a booking,
        // and a booking that was paid in the meantime is left alone.
        const cancelled = await tx.tournamentBooking.updateMany({
          where: {
            id: booking.id,
            status: "PENDING_PAYMENT",
            paymentExpiresAt: {
              lte: now,
            },
          },
          data: {
            status: "CANCELLED",
          },
        });

        if (cancelled.count === 0) {
          return;
        }

        if (booking.counterOfferId) {
          await tx.tournamentCounterOffer.updateMany({
            where: {
              id: booking.counterOfferId,
              status: "ACCEPTED",
            },
            data: {
              status: "EXPIRED",
            },
          });
        }

        await tx.tournamentPackage.updateMany({
          where: {
            id: booking.tournamentPackageId,
            status: TournamentPackageStatus.LOCKED,
          },
          data: {
            status: TournamentPackageStatus.AVAILABLE,
          },
        });
      }, TX_OPTIONS);
    }
  }

  // ==========================================
  // PLAYER: browse packages
  // ==========================================

  // Get all available, upcoming tournament packages for players
  async getAvailableTournamentPackages() {
    await this.expireOverduePayments();

    const packages =
      await this.prisma.tournamentPackage.findMany({
        where: {
          status: TournamentPackageStatus.AVAILABLE,
          // Past tournaments are not open for offers.
          tournamentDate: {
            gte: this.todayDate(),
          },
        },
        orderBy: [
          {
            tournamentDate: "asc",
          },
          {
            startTime: "asc",
          },
        ],
        include: {
          // Courts in the same query instead of one query per package
          courts: {
            select: {
              courtId: true,
            },
          },
        },
      });

    if (packages.length === 0) {
      return {
        tournamentPackages: [],
      };
    }

    // Get venue IDs used by these packages
    const venueIds = [
      ...new Set(packages.map((item) => item.venueId)),
    ];

    // Get venue names
    const venues =
      await this.prisma.venueApplicationDetails.findMany({
        where: {
          id: {
            in: venueIds,
          },
        },
        select: {
          id: true,
          venueName: true,
        },
      });

    const venueNames = new Map(
      venues.map((venue) => [
        venue.id,
        venue.venueName,
      ])
    );

    const tournamentPackages = packages.map((item) => {
      const { courts, ...rest } = item;

      return {
        ...rest,
        venueName: venueNames.get(item.venueId) || "Venue",
        tournamentDate: item.tournamentDate
          .toISOString()
          .slice(0, 10),
        courtIds: courts.map((court) => court.courtId),
      };
    });

    return {
      tournamentPackages,
    };
  }

  // Get details of one tournament package for a player.
  // Visible when it is open for offers, or when this player holds
  // an accepted / paid booking on it.
  async getAvailableTournamentPackage(
    playerId: string,
    packageId: string,
  ) {
    await this.expireOverduePayments();

    const tournamentPackage =
      await this.prisma.tournamentPackage.findUnique({
        where: {
          id: packageId,
        },
      });

    if (!tournamentPackage) {
      throw new NotFoundException(
        "Tournament package not found."
      );
    }

    // This player's most recent offer on the package (with its booking)
    const myOffer =
      await this.prisma.tournamentCounterOffer.findFirst({
        where: {
          tournamentPackageId: packageId,
          playerId,
        },
        orderBy: {
          createdAt: "desc",
        },
        include: {
          booking: true,
        },
      });

    const hasActiveBooking =
      myOffer?.booking?.status === "PENDING_PAYMENT" ||
      myOffer?.booking?.status === "CONFIRMED";

    const isOpen =
      tournamentPackage.status ===
        TournamentPackageStatus.AVAILABLE &&
      !this.isPastDate(tournamentPackage.tournamentDate);

    if (!isOpen && !hasActiveBooking) {
      throw new NotFoundException(
        "This tournament package is no longer available."
      );
    }

    // Get venue information
    const venue =
      await this.prisma.venueApplicationDetails.findUnique({
        where: {
          id: tournamentPackage.venueId,
        },
        select: {
          id: true,
          venueName: true,
          address: true,
          city: true,
          description: true,
        },
      });

    // Get the actual courts selected in this package
    const courtRecords =
      await this.prisma.tournamentPackageCourt.findMany({
        where: {
          tournamentPackageId: packageId,
        },
        select: {
          court: {
            select: {
              id: true,
              courtName: true,
              sport: true,
              courtType: true,
              maxPlayers: true,
              description: true,
            },
          },
        },
      });

    const courts = courtRecords.map(
      (record) => record.court
    );

    return {
      tournamentPackage: {
        ...tournamentPackage,
        tournamentDate: tournamentPackage.tournamentDate
          .toISOString()
          .slice(0, 10),
      },
      venue,
      courts,
      myOffer: myOffer ? this.toPlayerOffer(myOffer) : null,
    };
  }

  // ==========================================
  // PLAYER: counter-offers
  // ==========================================

  async createTournamentCounterOffer(
    playerId: string,
    tournamentPackageId: string,
    data: CreateTournamentCounterOfferDto,
  ) {
    const price = Number(data.proposedPricePKR);

    if (!Number.isInteger(price) || price <= 0) {
      throw new BadRequestException(
        "Proposed price must be a positive whole number.",
      );
    }

    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (
      !timeRegex.test(data.proposedStartTime) ||
      !timeRegex.test(data.proposedEndTime)
    ) {
      throw new BadRequestException("Please provide valid timings.");
    }

    if (data.proposedEndTime <= data.proposedStartTime) {
      throw new BadRequestException(
        "End time must be later than start time.",
      );
    }

    // Free packages whose payment window ran out before checking status.
    await this.expireOverduePayments();

    const tournamentPackage =
      await this.prisma.tournamentPackage.findUnique({
        where: { id: tournamentPackageId },
        include: {
          courts: {
            select: { courtId: true },
          },
        },
      });

    if (!tournamentPackage) {
      throw new NotFoundException("Tournament package not found.");
    }

    if (tournamentPackage.status !== TournamentPackageStatus.AVAILABLE) {
      throw new BadRequestException(
        "This tournament package is no longer available.",
      );
    }

    if (this.isPastDate(tournamentPackage.tournamentDate)) {
      throw new BadRequestException(
        "This tournament date has already passed. Counter-offers are closed.",
      );
    }

    const hasChanges =
      price !== tournamentPackage.pricePKR ||
      data.proposedStartTime !== tournamentPackage.startTime ||
      data.proposedEndTime !== tournamentPackage.endTime;

    if (!hasChanges) {
      throw new BadRequestException(
        "Please change the price or timings to make a counter offer.",
      );
    }

    const existingOffer =
      await this.prisma.tournamentCounterOffer.findFirst({
        where: {
          tournamentPackageId,
          playerId,
          status: "PENDING",
        },
      });

    if (existingOffer) {
      throw new BadRequestException(
        "You already have a pending counter offer for this tournament.",
      );
    }

    // The proposed time must be free on every court of the package.
    // The package's own listed time does not count as a conflict.
    const conflicts = await findCourtConflicts(this.prisma, {
      courtIds: tournamentPackage.courts.map((court) => court.courtId),
      date: tournamentPackage.tournamentDate.toISOString().slice(0, 10),
      startTime: data.proposedStartTime,
      endTime: data.proposedEndTime,
      excludePackageId: tournamentPackage.id,
    });

    if (
      conflicts.bookings.length > 0 ||
      conflicts.tournaments.length > 0
    ) {
      throw new BadRequestException(
        "The selected time is unavailable. One or more courts in this package are already booked during that time. Please choose a different time.",
      );
    }

    const counterOffer =
      await this.prisma.tournamentCounterOffer.create({
        data: {
          tournamentPackageId,
          playerId,
          proposedPricePKR: price,
          proposedStartTime: data.proposedStartTime,
          proposedEndTime: data.proposedEndTime,
          message: data.message?.trim() || null,
        },
      });

    return {
      message: "Your counter offer has been sent to the venue owner.",
      counterOffer,
    };
  }

  // Shape of an offer as the player sees it, with a single display status:
  // PENDING | ACCEPTED (awaiting payment) | CONFIRMED | REJECTED | EXPIRED
  private toPlayerOffer(offer: {
    id: string;
    tournamentPackageId: string;
    proposedPricePKR: number;
    proposedStartTime: string;
    proposedEndTime: string;
    message: string | null;
    status: string;
    respondedAt: Date | null;
    createdAt: Date;
    booking: {
      id: string;
      status: string;
      totalPricePKR: number;
      startTime: string | null;
      endTime: string | null;
      paymentExpiresAt: Date | null;
      paidAt: Date | null;
    } | null;
  }) {
    let displayStatus = offer.status;

    if (offer.status === "ACCEPTED" && offer.booking?.status === "CONFIRMED") {
      displayStatus = "CONFIRMED";
    }

    return {
      id: offer.id,
      tournamentPackageId: offer.tournamentPackageId,
      proposedPricePKR: offer.proposedPricePKR,
      proposedStartTime: offer.proposedStartTime,
      proposedEndTime: offer.proposedEndTime,
      message: offer.message,
      status: offer.status,
      displayStatus,
      respondedAt: offer.respondedAt,
      createdAt: offer.createdAt,
      booking: offer.booking
        ? {
            id: offer.booking.id,
            status: offer.booking.status,
            totalPricePKR: offer.booking.totalPricePKR,
            startTime: offer.booking.startTime,
            endTime: offer.booking.endTime,
            paymentExpiresAt: offer.booking.paymentExpiresAt,
            paidAt: offer.booking.paidAt,
          }
        : null,
    };
  }

  // "My Tournament Offers" for the logged-in player
  async getPlayerOffers(playerId: string) {
    await this.expireOverduePayments();

    const offers = await this.prisma.tournamentCounterOffer.findMany({
      where: {
        playerId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        booking: true,
        tournamentPackage: {
          select: {
            id: true,
            title: true,
            tournamentDate: true,
            startTime: true,
            endTime: true,
            pricePKR: true,
            courtCount: true,
            status: true,
            venue: {
              select: {
                venueName: true,
                address: true,
                city: true,
              },
            },
          },
        },
      },
    });

    return {
      offers: offers.map((offer) => ({
        ...this.toPlayerOffer(offer),
        tournamentPackage: {
          id: offer.tournamentPackage.id,
          title: offer.tournamentPackage.title,
          tournamentDate: offer.tournamentPackage.tournamentDate
            .toISOString()
            .slice(0, 10),
          startTime: offer.tournamentPackage.startTime,
          endTime: offer.tournamentPackage.endTime,
          pricePKR: offer.tournamentPackage.pricePKR,
          courtCount: offer.tournamentPackage.courtCount,
          status: offer.tournamentPackage.status,
          venueName: offer.tournamentPackage.venue.venueName,
          address: `${offer.tournamentPackage.venue.address}, ${offer.tournamentPackage.venue.city}`,
        },
      })),
    };
  }

  // Tournament notices for the player's notification bell.
  // Built from offer/booking records (no notifications table):
  // - accepted, awaiting payment: while the 1-hour window is open
  // - rejected: for 24 hours after the owner (or an auto-reject) responded
  // - payment expired: for 24 hours after the payment deadline passed
  // Rejected/expired notices disappear once the player has read them
  // (see markNotificationsSeen). "Pay now" stays until paid or expired,
  // because it needs action.
  async getPlayerNotifications(playerId: string) {
    await this.expireOverduePayments();

    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const packageSelect = {
      select: {
        id: true,
        title: true,
        tournamentDate: true,
        venue: {
          select: {
            venueName: true,
          },
        },
      },
    } as const;

    // One query at a time: the database pooler has very few connections,
    // so running these in parallel can exhaust it.
    const awaitingPayment = await this.prisma.tournamentBooking.findMany({
      where: {
        userId: playerId,
        status: "PENDING_PAYMENT",
        paymentExpiresAt: {
          gt: now,
        },
      },
      orderBy: { paymentExpiresAt: "asc" },
      include: { tournamentPackage: packageSelect },
    });

    const rejected = await this.prisma.tournamentCounterOffer.findMany({
      where: {
        playerId,
        status: "REJECTED",
        playerSeenAt: null,
        respondedAt: {
          gte: dayAgo,
        },
      },
      orderBy: { respondedAt: "desc" },
      include: { tournamentPackage: packageSelect },
    });

    const expired = await this.prisma.tournamentCounterOffer.findMany({
      where: {
        playerId,
        status: "EXPIRED",
        playerSeenAt: null,
        booking: {
          paymentExpiresAt: {
            gte: dayAgo,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      include: {
        booking: true,
        tournamentPackage: packageSelect,
      },
    });

    const packageInfo = (pkg: {
      id: string;
      title: string;
      tournamentDate: Date;
      venue: { venueName: string };
    }) => ({
      tournamentPackageId: pkg.id,
      title: pkg.title,
      tournamentDate: pkg.tournamentDate.toISOString().slice(0, 10),
      venueName: pkg.venue.venueName,
    });

    return {
      awaitingPayment: awaitingPayment.map((booking) => ({
        bookingId: booking.id,
        ...packageInfo(booking.tournamentPackage),
        totalPricePKR: booking.totalPricePKR,
        startTime: booking.startTime,
        endTime: booking.endTime,
        paymentExpiresAt: booking.paymentExpiresAt,
      })),
      rejected: rejected.map((offer) => ({
        offerId: offer.id,
        ...packageInfo(offer.tournamentPackage),
        proposedPricePKR: offer.proposedPricePKR,
        respondedAt: offer.respondedAt,
      })),
      expired: expired.map((offer) => ({
        offerId: offer.id,
        ...packageInfo(offer.tournamentPackage),
        totalPricePKR: offer.booking?.totalPricePKR ?? offer.proposedPricePKR,
        paymentExpiresAt: offer.booking?.paymentExpiresAt ?? null,
      })),
    };
  }

  // Marks the given rejected/expired notices as read by the player.
  // Only the player's own offers in a final state are touched.
  async markNotificationsSeen(playerId: string, offerIds: unknown) {
    const ids = Array.isArray(offerIds)
      ? offerIds.filter((id): id is string => typeof id === "string")
      : [];

    if (ids.length === 0) {
      return { updated: 0 };
    }

    const result = await this.prisma.tournamentCounterOffer.updateMany({
      where: {
        id: { in: ids },
        playerId,
        status: { in: ["REJECTED", "EXPIRED"] },
        playerSeenAt: null,
      },
      data: {
        playerSeenAt: new Date(),
      },
    });

    return { updated: result.count };
  }

  // ==========================================
  // PLAYER: payment
  // ==========================================

  // Simulated payment, same as normal bookings: confirming marks it paid.
  // The deadline is enforced here, so a stale countdown on the page
  // cannot pay an expired booking.
  // usePoints: take the allowed reward-points discount off the price.
  async payTournamentBooking(
    playerId: string,
    bookingId: string,
    options: { usePoints?: boolean } = {},
  ) {
    const booking = await this.prisma.tournamentBooking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException("Tournament booking not found.");
    }

    if (booking.userId !== playerId) {
      throw new ForbiddenException(
        "This tournament booking does not belong to you.",
      );
    }

    if (booking.status === "CONFIRMED") {
      return {
        message: "This tournament booking is already paid.",
        booking,
      };
    }

    if (booking.status !== "PENDING_PAYMENT") {
      throw new BadRequestException(
        "This tournament booking is no longer awaiting payment.",
      );
    }

    const now = new Date();

    if (!booking.paymentExpiresAt || booking.paymentExpiresAt <= now) {
      await this.expireOverduePayments();

      throw new BadRequestException(
        "Your 1-hour payment window has expired. The tournament is no longer reserved for you.",
      );
    }

    const confirmed = await this.prisma.$transaction(async (tx) => {
      // Only succeeds if still unpaid and still inside the deadline.
      const paid = await tx.tournamentBooking.updateMany({
        where: {
          id: bookingId,
          userId: playerId,
          status: "PENDING_PAYMENT",
          paymentExpiresAt: {
            gt: now,
          },
        },
        data: {
          status: "CONFIRMED",
          paidAt: now,
        },
      });

      if (paid.count === 0) {
        throw new BadRequestException(
          "Your payment window has expired or this booking is no longer active.",
        );
      }

      await tx.tournamentPackage.updateMany({
        where: {
          id: booking.tournamentPackageId,
          status: TournamentPackageStatus.LOCKED,
        },
        data: {
          status: TournamentPackageStatus.BOOKED,
        },
      });

      // Reward points: use them (optional), then earn for this booking.
      if (options.usePoints === true) {
        const discount = await this.rewards.redeemForPayment(tx, {
          userId: playerId,
          pricePKR: booking.totalPricePKR,
          ref: { tournamentBookingId: bookingId },
          reason: "Discount on tournament booking",
        });

        await tx.tournamentBooking.update({
          where: { id: bookingId },
          data: { rewardDiscountPKR: discount },
        });
      }

      const reward = await this.rewards.awardForPaidBooking(tx, {
        userId: playerId,
        ref: { tournamentBookingId: bookingId },
        kind: "TOURNAMENT",
        reason: "Tournament booking",
      });

      const updatedBooking = await tx.tournamentBooking.findUnique({
        where: { id: bookingId },
      });

      return { booking: updatedBooking, reward };
    }, TX_OPTIONS);

    return {
      message: "Payment successful. The tournament is booked for you.",
      booking: confirmed.booking,
      reward: confirmed.reward,
    };
  }

  // ==========================================
  // OWNER: counter-offers
  // ==========================================

  private async getOwnerVenueIds(userId: string) {
    const owner = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        venueOwnerPersonal: {
          select: {
            venues: {
              select: { id: true },
            },
          },
        },
      },
    });

    if (!owner?.venueOwnerPersonal) {
      throw new ForbiddenException(
        "You do not have a venue owner profile."
      );
    }

    return owner.venueOwnerPersonal.venues.map((venue) => venue.id);
  }

  // All counter-offers on the logged-in owner's packages
  async getOwnerCounterOffers(userId: string) {
    await this.expireOverduePayments();

    const venueIds = await this.getOwnerVenueIds(userId);

    if (venueIds.length === 0) {
      return { offers: [] };
    }

    const offers = await this.prisma.tournamentCounterOffer.findMany({
      where: {
        tournamentPackage: {
          venueId: {
            in: venueIds,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        booking: true,
        player: {
          select: {
            id: true,
            name: true,
            email: true,
            playerProfile: {
              select: {
                displayName: true,
                city: true,
                skillLevel: true,
                profilePicture: true,
              },
            },
          },
        },
        tournamentPackage: {
          select: {
            id: true,
            title: true,
            tournamentDate: true,
            startTime: true,
            endTime: true,
            pricePKR: true,
            courtCount: true,
            status: true,
            venue: {
              select: {
                venueName: true,
              },
            },
          },
        },
      },
    });

    return {
      offers: offers.map((offer) => ({
        id: offer.id,
        status: offer.status,
        proposedPricePKR: offer.proposedPricePKR,
        proposedStartTime: offer.proposedStartTime,
        proposedEndTime: offer.proposedEndTime,
        message: offer.message,
        respondedAt: offer.respondedAt,
        createdAt: offer.createdAt,
        player: {
          id: offer.player.id,
          name: offer.player.playerProfile?.displayName || offer.player.name,
          email: offer.player.email,
          city: offer.player.playerProfile?.city ?? null,
          skillLevel: offer.player.playerProfile?.skillLevel ?? null,
          profilePicture: offer.player.playerProfile?.profilePicture ?? null,
        },
        tournamentPackage: {
          id: offer.tournamentPackage.id,
          title: offer.tournamentPackage.title,
          tournamentDate: offer.tournamentPackage.tournamentDate
            .toISOString()
            .slice(0, 10),
          startTime: offer.tournamentPackage.startTime,
          endTime: offer.tournamentPackage.endTime,
          pricePKR: offer.tournamentPackage.pricePKR,
          courtCount: offer.tournamentPackage.courtCount,
          status: offer.tournamentPackage.status,
          venueName: offer.tournamentPackage.venue.venueName,
        },
        booking: offer.booking
          ? {
              id: offer.booking.id,
              status: offer.booking.status,
              paymentExpiresAt: offer.booking.paymentExpiresAt,
              paidAt: offer.booking.paidAt,
            }
          : null,
      })),
    };
  }

  // Loads an offer and checks the logged-in owner owns its venue.
  private async getOwnedOffer(userId: string, offerId: string) {
    const offer = await this.prisma.tournamentCounterOffer.findUnique({
      where: { id: offerId },
      include: {
        tournamentPackage: true,
      },
    });

    if (!offer) {
      throw new NotFoundException("Counter offer not found.");
    }

    await this.checkVenueOwnership(
      userId,
      offer.tournamentPackage.venueId,
    );

    return offer;
  }

  // Accept an offer.
  // If the proposed time now overlaps normal bookings, nothing is changed
  // and a 409 with code BOOKING_CONFLICT lists them. The owner may then
  // call again with overrideBookingIds to cancel exactly those bookings.
  // Everything is rechecked inside one serializable transaction.
  async acceptCounterOffer(
    userId: string,
    offerId: string,
    body: { overrideBookingIds?: unknown },
  ) {
    const overrideIds = Array.isArray(body?.overrideBookingIds)
      ? body.overrideBookingIds.filter(
          (id): id is string => typeof id === "string",
        )
      : [];

    await this.expireOverduePayments();

    const offer = await this.getOwnedOffer(userId, offerId);

    if (offer.status !== "PENDING") {
      throw new BadRequestException(
        "This counter offer has already been answered.",
      );
    }

    if (
      offer.tournamentPackage.status !==
      TournamentPackageStatus.AVAILABLE
    ) {
      throw new BadRequestException(
        "This tournament package is already reserved for another player.",
      );
    }

    if (this.isPastDate(offer.tournamentPackage.tournamentDate)) {
      throw new BadRequestException(
        "This tournament date has already passed.",
      );
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const now = new Date();
          const pkg = offer.tournamentPackage;
          const date = pkg.tournamentDate.toISOString().slice(0, 10);

          const courtRecords = await tx.tournamentPackageCourt.findMany({
            where: { tournamentPackageId: pkg.id },
            select: { courtId: true },
          });

          // Recheck availability now: it may have changed since the
          // player submitted the offer.
          const conflicts = await findCourtConflicts(tx, {
            courtIds: courtRecords.map((court) => court.courtId),
            date,
            startTime: offer.proposedStartTime,
            endTime: offer.proposedEndTime,
            excludePackageId: pkg.id,
            now,
          });

          // Another tournament cannot be overridden.
          if (conflicts.tournaments.length > 0) {
            throw new ConflictException(
              "The proposed time overlaps another tournament on these courts. This offer cannot be accepted.",
            );
          }

          if (conflicts.bookings.length > 0) {
            const approved = new Set(overrideIds);
            const allApproved = conflicts.bookings.every((booking) =>
              approved.has(booking.id),
            );

            if (!allApproved) {
              throw new ConflictException({
                statusCode: 409,
                code: "BOOKING_CONFLICT",
                message:
                  "An existing booking already occupies this time slot. Accepting this offer will block the existing booking time. Do you want to proceed?",
                conflicts: conflicts.bookings,
              });
            }

            // Owner confirmed: cancel exactly the conflicting bookings.
            const conflictIds = conflicts.bookings.map((booking) => booking.id);

            await tx.booking.updateMany({
              where: {
                id: { in: conflictIds },
                status: { not: "CANCELLED" },
              },
              data: {
                status: "CANCELLED",
              },
            });

            // Same as a cancelled split booking: open invitations end.
            await tx.bookingParticipant.updateMany({
              where: {
                bookingId: { in: conflictIds },
                invitationStatus: "PENDING",
              },
              data: {
                invitationStatus: "CANCELLED",
              },
            });

            // Paid bookings lose their earned points and get used
            // points back; affected players' tiers are recalculated.
            for (const conflictId of conflictIds) {
              await this.rewards.reverseForCancelledBooking(tx, {
                bookingId: conflictId,
              });
            }
          }

          // Lock the package (only one accept can win).
          const locked = await tx.tournamentPackage.updateMany({
            where: {
              id: pkg.id,
              status: TournamentPackageStatus.AVAILABLE,
            },
            data: {
              status: TournamentPackageStatus.LOCKED,
            },
          });

          if (locked.count === 0) {
            throw new ConflictException(
              "This tournament package was just reserved. Please refresh.",
            );
          }

          const accepted = await tx.tournamentCounterOffer.updateMany({
            where: {
              id: offer.id,
              status: "PENDING",
            },
            data: {
              status: "ACCEPTED",
              respondedAt: now,
            },
          });

          if (accepted.count === 0) {
            throw new ConflictException(
              "This counter offer was just answered. Please refresh.",
            );
          }

          const booking = await tx.tournamentBooking.create({
            data: {
              tournamentPackageId: pkg.id,
              userId: offer.playerId,
              counterOfferId: offer.id,
              status: "PENDING_PAYMENT",
              totalPricePKR: offer.proposedPricePKR,
              startTime: offer.proposedStartTime,
              endTime: offer.proposedEndTime,
              paymentExpiresAt: new Date(
                now.getTime() + TOURNAMENT_PAYMENT_MINUTES * 60 * 1000,
              ),
            },
          });

          // Every other pending offer on this package is rejected.
          const autoRejected = await tx.tournamentCounterOffer.updateMany({
            where: {
              tournamentPackageId: pkg.id,
              status: "PENDING",
              id: { not: offer.id },
            },
            data: {
              status: "REJECTED",
              respondedAt: now,
            },
          });

          return {
            message:
              "Offer accepted. The player has 1 hour to complete payment.",
            booking,
            autoRejectedCount: autoRejected.count,
            cancelledBookingCount: conflicts.bookings.length,
          };
        },
        {
          ...TX_OPTIONS,
          isolationLevel: "Serializable",
        },
      );
    } catch (error: unknown) {
      if (this.isSerializationError(error)) {
        throw new ConflictException(
          "These courts were updated at the same time by someone else. Please try again.",
        );
      }

      throw error;
    }
  }

  // Reject an offer. The package stays AVAILABLE for other offers.
  async rejectCounterOffer(userId: string, offerId: string) {
    const offer = await this.getOwnedOffer(userId, offerId);

    const rejected = await this.prisma.tournamentCounterOffer.updateMany({
      where: {
        id: offer.id,
        status: "PENDING",
      },
      data: {
        status: "REJECTED",
        respondedAt: new Date(),
      },
    });

    if (rejected.count === 0) {
      throw new BadRequestException(
        "This counter offer has already been answered.",
      );
    }

    return {
      message: "Counter offer rejected.",
    };
  }
}
