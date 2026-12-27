import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Saved ("favourite") venues of a player.
@Injectable()
export class FavoritesService {
  constructor(private prisma: PrismaService) {}

  // Ids only — the client matches them with the public venue list.
  async listIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.favoriteVenue.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { venueId: true },
    });
    return rows.map((r) => r.venueId);
  }

  // Saving twice is fine (no error, no duplicate row).
  async add(userId: string, venueId: string) {
    const venue = await this.prisma.venueApplicationDetails.findFirst({
      where: { id: venueId, status: 'APPROVED', isActive: true },
      select: { id: true },
    });
    if (!venue) throw new NotFoundException('Venue not found');

    await this.prisma.favoriteVenue.upsert({
      where: { userId_venueId: { userId, venueId } },
      create: { userId, venueId },
      update: {},
    });
    return { venueId, saved: true };
  }

  // Removing something that is not saved is fine too.
  async remove(userId: string, venueId: string) {
    await this.prisma.favoriteVenue.deleteMany({ where: { userId, venueId } });
    return { venueId, saved: false };
  }
}
