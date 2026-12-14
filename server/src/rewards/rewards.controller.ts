import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import { Role } from '@prisma/client';

import { Roles } from '../common/decorators/role.decorators';
import { RolesGuard } from '../common/guards/role.guards';
import { RewardsService } from './rewards.service';

@Controller('rewards')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.PLAYER)
export class RewardsController {
  constructor(private readonly rewards: RewardsService) {}

  // Balance, tier, progress, rules and points history
  @Get('me')
  getMyRewards(@Session() session: UserSession) {
    return this.rewards.getMyRewards(session.user.id);
  }

  // Unread "earned points" / "level up" notices for the bell
  @Get('notifications')
  getNotifications(@Session() session: UserSession) {
    return this.rewards.getNotifications(session.user.id);
  }

  // { ids: string[] }
  @Post('notifications/seen')
  markSeen(
    @Session() session: UserSession,
    @Body() body: { ids?: string[] },
  ) {
    return this.rewards.markNotificationsSeen(session.user.id, body?.ids);
  }
}
