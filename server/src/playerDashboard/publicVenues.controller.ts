import { Controller, Get, Param, Query } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { playerDashboardService } from './playerDashboard.service';
import { PublicVenuesService } from './publicVenues.service';

// Public routes (no login). Kept in a separate controller because
// playerDashboardController is guarded for PLAYER at class level, and the
// auth module protects every route unless it is marked @AllowAnonymous().
@Controller('player')
@AllowAnonymous()
export class PublicVenuesController {
  constructor(
    private readonly playerservice: playerDashboardService,
    private readonly publicVenues: PublicVenuesService,
  ) {}

  // GET /player/public-venues — approved + active venues with sports, prices,
  // open days, discount and rating (landing and /venues pages).
  @Get('public-venues')
  getPublicVenues() {
    return this.publicVenues.listVenues();
  }

  // GET /player/public-venues/:venueId — one venue + its active courts (read-only)
  @Get('public-venues/:venueId')
  getPublicVenue(@Param('venueId') venueId: string) {
    return this.publicVenues.getVenue(venueId);
  }

  // GET /player/public-courts/:courtId — court details, photos, 3D model URL, weekly schedule
  @Get('public-courts/:courtId')
  getPublicCourt(@Param('courtId') courtId: string) {
    return this.playerservice.getCourt(courtId);
  }

  // GET /player/public-courts/:courtId/slots?date=YYYY-MM-DD — which slots are free/booked.
  // Viewing is public; creating a booking is still player-only (POST /player/bookings).
  @Get('public-courts/:courtId/slots')
  getPublicSlots(
    @Param('courtId') courtId: string,
    @Query('date') date: string,
  ) {
    return this.playerservice.getSlots(courtId, date);
  }
}
