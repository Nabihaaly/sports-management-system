import { Module } from '@nestjs/common';
import { playerDashboardController } from './playerDashboard.controller';
import { playerDashboardService } from './playerDashboard.service';
import { PublicVenuesController } from './publicVenues.controller';
import { PublicVenuesService } from './publicVenues.service';
import { RewardsModule } from '../rewards/rewards.module';

@Module({
  imports: [RewardsModule],
  controllers: [PublicVenuesController, playerDashboardController],
  providers: [playerDashboardService, PublicVenuesService],
  exports: [playerDashboardService], // used by PaymentsModule to confirm paid bookings
})
export class playerDashboardModule {}
