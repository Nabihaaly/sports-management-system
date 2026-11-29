import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  async listForVenue(venueId: string) {
    const [agg, reviews] = await Promise.all([
      this.prisma.review.aggregate({
        where: { venueId },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      this.prisma.review.findMany({
        where: { venueId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          user: {
            select: {
              name: true,
              playerProfile: {
                select: { displayName: true, profilePicture: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      rating: {
        average: Math.round((agg._avg.rating ?? 0) * 10) / 10,
        count: agg._count._all,
      },
      reviews: reviews.map(({ user, ...review }) => ({
        ...review,
        author: {
          name: user.playerProfile?.displayName || user.name,
          profilePicture: user.playerProfile?.profilePicture ?? null,
        },
      })),
    };
  }

  // A player may review a venue only after a CONFIRMED booking there
  // (as the booker or as a split-booking participant).
  private async hasPlayedAt(userId: string, venueId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: {
        status: BookingStatus.CONFIRMED,
        court: { venueId },
        OR: [{ userId }, { participants: { some: { userId } } }],
      },
      select: { id: true },
    });
    return !!booking;
  }

  async mine(userId: string, venueId: string) {
    const [review, canReview] = await Promise.all([
      this.prisma.review.findUnique({
        where: { venueId_userId: { venueId, userId } },
        select: { id: true, rating: true, comment: true, updatedAt: true },
      }),
      this.hasPlayedAt(userId, venueId),
    ]);
    return { review, canReview };
  }

  async save(userId: string, venueId: string, dto: CreateReviewDto) {
    const venue = await this.prisma.venueApplicationDetails.findFirst({
      where: { id: venueId, status: 'APPROVED' },
      select: { id: true },
    });
    if (!venue) throw new NotFoundException('Venue not found');

    if (!(await this.hasPlayedAt(userId, venueId))) {
      throw new ForbiddenException(
        'You can review a venue after a confirmed booking there',
      );
    }

    const comment = dto.comment?.trim() || null;

    return this.prisma.review.upsert({
      where: { venueId_userId: { venueId, userId } },
      create: { venueId, userId, rating: dto.rating, comment },
      update: { rating: dto.rating, comment },
      select: { id: true, rating: true, comment: true, updatedAt: true },
    });
  }
}
