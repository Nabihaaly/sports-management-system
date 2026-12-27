import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { playerDashboardModule } from '../playerDashboard/playerDashboard.module';
import { RewardsModule } from '../rewards/rewards.module';
import { PaymentsController, PaymentsWebhookController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { SafepayClient } from './safepay.client';

@Module({
  imports: [PrismaModule, playerDashboardModule, RewardsModule],
  controllers: [PaymentsWebhookController, PaymentsController],
  providers: [PaymentsService, SafepayClient],
})
export class PaymentsModule {}
