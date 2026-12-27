import { Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import { Role } from '@prisma/client';
import { RolesGuard } from 'src/common/guards/role.guards';
import { Roles } from 'src/common/decorators/role.decorators';
import { FavoritesService } from './favorites.service';

// Players only.
@Controller('favorites')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.PLAYER)
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  // GET /favorites — ids of the venues I saved (newest first)
  @Get()
  list(@Session() session: UserSession) {
    return this.favorites.listIds(session.user.id);
  }

  // POST /favorites/:venueId — save a venue
  @Post(':venueId')
  add(@Session() session: UserSession, @Param('venueId') venueId: string) {
    return this.favorites.add(session.user.id, venueId);
  }

  // DELETE /favorites/:venueId — un-save a venue
  @Delete(':venueId')
  remove(@Session() session: UserSession, @Param('venueId') venueId: string) {
    return this.favorites.remove(session.user.id, venueId);
  }
}
