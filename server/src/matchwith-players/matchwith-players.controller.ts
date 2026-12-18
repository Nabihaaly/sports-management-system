import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import { Role } from '@prisma/client';
import { Roles } from 'src/common/decorators/role.decorators';
import { RolesGuard } from 'src/common/guards/role.guards';
import { MatchwithPlayersService } from './matchwith-players.service';

@Controller('matchwith-players')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.PLAYER)
export class MatchwithPlayersController {
  constructor(
    private readonly matchService: MatchwithPlayersService,
  ) {}

  @Post()
  createRequest(
    @Session() session: UserSession,
    @Body()
    body: {
      preferredSport: string;
      availableFrom: string;
      availableUntil: string;
      budget: number;
    },
  ) {
    return this.matchService.createRequest(session.user.id, body);
  }

  @Get('matches')
  getMatches(
    @Session() session: UserSession,
    @Query('courtId') courtId?: string,
    @Query('limit') limit?: string,
  ) {
    const topK = Math.min(Math.max(Number(limit) || 10, 1), 10);
    return this.matchService.getMatchedPlayers(session.user.id, {
      courtId,
      limit: topK,
    });
  }
}