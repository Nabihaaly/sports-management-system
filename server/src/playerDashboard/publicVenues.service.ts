import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type Rating = { average: number; count: number };

// usual 2000, price 1500 → 25. No usual price (or not higher) → 0.
export function discountPercent(price: number, usual?: number | null): number {
  if (!usual || usual <= price) return 0;
  return Math.round((1 - price / usual) * 100);
}

const upper = (days: string[]) => days.map((d) => d.trim().toUpperCase());

// Read-only data for the public venues list and venue page.
// Only approved + active venues and active courts; no owner details.
@Injectable()
export class PublicVenuesService {
  constructor(private prisma: PrismaService) {}

  private async ratings(venueIds: string[]): Promise<Map<string, Rating>> {
    if (venueIds.length === 0) return new Map();

    const rows = await this.prisma.review.groupBy({
      by: ['venueId'],
      where: { venueId: { in: venueIds } },
      _avg: { rating: true },
      _count: { _all: true },
    });

    return new Map(
      rows.map((r) => [
        r.venueId,
        {
          average: Math.round((r._avg.rating ?? 0) * 10) / 10,
          count: r._count._all,
        },
      ]),
    );
  }

  // List: one entry per venue, with one "service" per sport
  // (court count, lowest price, discount) and the weekdays the venue is open.
  async listVenues() {
    const venues = await this.prisma.venueApplicationDetails.findMany({
      where: { status: 'APPROVED', isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        venueName: true,
        address: true,
        city: true,
        images: true,
        courtsPriceRange: true,
        courts: {
          where: { isActive: true },
          select: {
            sport: true,
            pricePerSlotPKR: true,
            usualPricePKR: true,
            operatingDays: true,
          },
        },
      },
    });

    const ratings = await this.ratings(venues.map((v) => v.id));

    return venues.map(({ courts, ...venue }) => {
      const bySport = new Map<string, typeof courts>();
      for (const court of courts) {
        bySport.set(court.sport, [...(bySport.get(court.sport) ?? []), court]);
      }

      const services = [...bySport.entries()].map(([sport, list]) => {
        const cheapest = list.reduce((a, b) =>
          b.pricePerSlotPKR < a.pricePerSlotPKR ? b : a,
        );
        const discount = discountPercent(
          cheapest.pricePerSlotPKR,
          cheapest.usualPricePKR,
        );
        return {
          sport,
          courtCount: list.length,
          fromPricePKR: cheapest.pricePerSlotPKR,
          usualPricePKR: discount > 0 ? cheapest.usualPricePKR : null,
          discountPercent: Math.max(
            ...list.map((c) => discountPercent(c.pricePerSlotPKR, c.usualPricePKR)),
          ),
          openDays: [...new Set(list.flatMap((c) => upper(c.operatingDays)))],
        };
      });

      return {
        ...venue,
        courtCount: courts.length,
        sports: services.map((s) => s.sport),
        services,
        openDays: [...new Set(services.flatMap((s) => s.openDays))],
        maxDiscountPercent: Math.max(0, ...services.map((s) => s.discountPercent)),
        rating: ratings.get(venue.id) ?? { average: 0, count: 0 },
      };
    });
  }

  // One venue with its active courts (photos, 3D model URL, price, schedule days).
  async getVenue(venueId: string) {
    const venue = await this.prisma.venueApplicationDetails.findFirst({
      where: { id: venueId, status: 'APPROVED', isActive: true },
      select: {
        id: true,
        venueName: true,
        description: true,
        address: true,
        city: true,
        images: true,
        sizeOfVenue: true,
        courtsPriceRange: true,
        contactPhone: true,
        courts: {
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          include: {
            availabilities: {
              where: { isActive: true },
              select: { dayOfWeek: true },
            },
          },
        },
      },
    });

    if (!venue) throw new NotFoundException('Venue not found');

    const ratings = await this.ratings([venue.id]);

    const courts = venue.courts.map(({ availabilities, ...court }) => ({
      ...court,
      discountPercent: discountPercent(court.pricePerSlotPKR, court.usualPricePKR),
      // weekdays that really have bookable slots
      openDays: [...new Set(availabilities.map((a) => a.dayOfWeek as string))],
    }));

    return {
      ...venue,
      courts,
      maxDiscountPercent: Math.max(0, ...courts.map((c) => c.discountPercent)),
      rating: ratings.get(venue.id) ?? { average: 0, count: 0 },
    };
  }
}
