import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service";

import { TournamentPackageStatus } from "@prisma/client";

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
  constructor(private readonly prisma: PrismaService) {}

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

    const ownerVenues = user.venueOwnerPersonal.venues;

    const venues = await Promise.all(
      ownerVenues.map(async (venue) => {
        const courts = await this.prisma.court.findMany({
          where: {
            venueId: venue.id,
          },
          select: {
            id: true,
          },
        });

        return {
          id: venue.id,
          venueName: venue.venueName,
          courts,
        };
      })
    );

    return {
      venues,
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
        // Check regular bookings
        const existingBooking = await tx.booking.findFirst({
          where: {
            courtId: {
              in: courtIds,
            },
            bookingDate: tournamentDate,
            startTime: {
              lt: endTime,
            },
            endTime: {
              gt: startTime,
            },
          },
        });

        if (existingBooking) {
          throw new BadRequestException(
            "One or more selected courts already have a booking during this time."
          );
        }

        // Check other tournament packages
        const existingTournament =
          await tx.tournamentPackageCourt.findFirst({
            where: {
              courtId: {
                in: courtIds,
              },
              tournamentPackage: {
                tournamentDate: date,
                startTime: {
                  lt: endTime,
                },
                endTime: {
                  gt: startTime,
                },
                status: {
                  in: [
                    TournamentPackageStatus.AVAILABLE,
                    TournamentPackageStatus.BOOKED,
                  ],
                },
              },
            },
          });

        if (existingTournament) {
          throw new BadRequestException(
            "One or more selected courts are already reserved for another tournament."
          );
        }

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
      }
    );

    return {
      message: "Tournament package created successfully.",
      tournamentPackage,
    };
  }

  // Get all tournament packages belonging to this owner
  async getOwnerTournamentPackages(userId: string) {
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
      });

    const tournamentPackages = await Promise.all(
      packages.map(async (item) => {
        const courtRecords =
          await this.prisma.tournamentPackageCourt.findMany({
            where: {
              tournamentPackageId: item.id,
            },
            select: {
              courtId: true,
            },
          });

        return {
          ...item,
          venueName: venueNames.get(item.venueId) || "",
          tournamentDate: item.tournamentDate
            .toISOString()
            .slice(0, 10),
          courtIds: courtRecords.map(
            (court) => court.courtId
          ),
        };
      })
    );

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

        // Check regular court bookings for the new date and time
        const existingBooking = await tx.booking.findFirst({
          where: {
            courtId: {
              in: courtIds,
            },
            bookingDate: tournamentDate,
            startTime: {
              lt: endTime,
            },
            endTime: {
              gt: startTime,
            },
          },
        });

        if (existingBooking) {
          throw new BadRequestException(
            "One or more selected courts already have a regular booking during this time."
          );
        }

        // Check other tournament packages, excluding this package
        const existingTournament =
          await tx.tournamentPackageCourt.findFirst({
            where: {
              courtId: {
                in: courtIds,
              },
              tournamentPackage: {
                id: {
                  not: packageId,
                },
                tournamentDate: date,
                startTime: {
                  lt: endTime,
                },
                endTime: {
                  gt: startTime,
                },
                status: {
                  in: [
                    TournamentPackageStatus.AVAILABLE,
                    TournamentPackageStatus.BOOKED,
                  ],
                },
              },
            },
          });

        if (existingTournament) {
          throw new BadRequestException(
            "One or more selected courts are already reserved for another tournament."
          );
        }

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
      }
    );

    return {
      message: "Tournament package updated successfully.",
      tournamentPackage: updatedPackage,
    };
  }


  // Get all available tournament packages for players
  async getAvailableTournamentPackages() {
    const packages =
      await this.prisma.tournamentPackage.findMany({
        where: {
          status: TournamentPackageStatus.AVAILABLE,
        },
        orderBy: [
          {
            tournamentDate: "asc",
          },
          {
            startTime: "asc",
          },
        ],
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

    // Get selected courts for every package
    const tournamentPackages = await Promise.all(
      packages.map(async (item) => {
        const courtRecords =
          await this.prisma.tournamentPackageCourt.findMany({
            where: {
              tournamentPackageId: item.id,
            },
            select: {
              courtId: true,
            },
          });

        return {
          ...item,
          venueName: venueNames.get(item.venueId) || "Venue",
          tournamentDate: item.tournamentDate
            .toISOString()
            .slice(0, 10),
          courtIds: courtRecords.map(
            (court) => court.courtId
          ),
        };
      })
    );

    return {
      tournamentPackages,
    };
  }

  // Get details of one available tournament package for players
  async getAvailableTournamentPackage(packageId: string) {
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

    if (
      tournamentPackage.status !==
      TournamentPackageStatus.AVAILABLE
    ) {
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
    };
  }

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

  const tournamentPackage =
    await this.prisma.tournamentPackage.findUnique({
      where: { id: tournamentPackageId },
    });

  if (!tournamentPackage) {
    throw new NotFoundException("Tournament package not found.");
  }

  if (tournamentPackage.status !== TournamentPackageStatus.AVAILABLE) {
    throw new BadRequestException(
      "This tournament package is no longer available.",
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
}