import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AllowAnonymous, AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import { Role } from '@prisma/client';
import { RolesGuard } from 'src/common/guards/role.guards';
import { Roles } from 'src/common/decorators/role.decorators';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  // GET /reviews/venue/:venueId — public: average, count and the latest reviews
  @Get('venue/:venueId')
  @AllowAnonymous()
  list(@Param('venueId') venueId: string) {
    return this.reviews.listForVenue(venueId);
  }

  // GET /reviews/venue/:venueId/mine — the player's own review + whether they may review
  @Get('venue/:venueId/mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.PLAYER)
  mine(@Session() session: UserSession, @Param('venueId') venueId: string) {
    return this.reviews.mine(session.user.id, venueId);
  }

  // POST /reviews/venue/:venueId — create or update the player's review.
  // Only players with a confirmed booking at this venue can review it.
  @Post('venue/:venueId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.PLAYER)
  save(
    @Session() session: UserSession,
    @Param('venueId') venueId: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.save(session.user.id, venueId, dto);
  }
}
