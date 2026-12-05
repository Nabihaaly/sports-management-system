import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import { Role } from '@prisma/client';
import { RolesGuard } from 'src/common/guards/role.guards';
import { Roles } from 'src/common/decorators/role.decorators';
import { LiveService } from './live.service';
import { StartLiveDto } from './dto/start-live.dto';

// Go Live is a player feature (SRS FR-12 / FR-13): every route needs a logged-in player.
@Controller('live')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.PLAYER)
export class LiveController {
  constructor(private readonly live: LiveService) {}

  // GET /live — streams this player may watch right now
  // (friends' streams + public streams), each marked with isFriend.
  @Get()
  list(@Session() session: UserSession) {
    return this.live.listWatchable(session.user.id);
  }

  // GET /live/mine — the player's own running stream, if any (to resume after a refresh)
  @Get('mine')
  mine(@Session() session: UserSession) {
    return this.live.mine(session.user.id);
  }

  // GET /live/by-profile/:profileId — is this player live, and may I watch?
  // Used on the player profile page (FR-13).
  @Get('by-profile/:profileId')
  byProfile(@Session() session: UserSession, @Param('profileId') profileId: string) {
    return this.live.byProfile(session.user.id, profileId);
  }

  // POST /live/start — start a stream; returns the stream and a publish token
  @Post('start')
  start(@Session() session: UserSession, @Body() dto: StartLiveDto) {
    return this.live.start(session.user.id, dto);
  }

  // POST /live/:id/end — host only
  @Post(':id/end')
  end(@Session() session: UserSession, @Param('id') id: string) {
    return this.live.end(session.user.id, id);
  }

  // GET /live/:id/token — join token. Host: can publish. Viewer: watch + chat only.
  // Refused unless the stream is public, or the viewer is the host's friend.
  @Get(':id/token')
  token(@Session() session: UserSession, @Param('id') id: string) {
    return this.live.joinToken(session.user.id, id);
  }

  // GET /live/:id — stream details (same access rule as the token)
  @Get(':id')
  getOne(@Session() session: UserSession, @Param('id') id: string) {
    return this.live.getOne(session.user.id, id);
  }
}
