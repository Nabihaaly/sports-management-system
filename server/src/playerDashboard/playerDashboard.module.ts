import { Module } from '@nestjs/common';
import { playerDashboardController } from './playerDashboard.controller';
import { playerDashboardService } from './playerDashboard.service';
import { PublicVenuesController } from './publicVenues.controller';
import { PublicVenuesService } from './publicVenues.service';

@Module({
  controllers: [PublicVenuesController, playerDashboardController],
  providers: [playerDashboardService, PublicVenuesService]
})
export class playerDashboardModule {}
