
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Session,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@thallesp/nestjs-better-auth";
import { Role } from "@prisma/client";

import { TournamentService } from "./tournament.service";
import { Roles } from "../common/decorators/role.decorators";
import { RolesGuard } from "../common/guards/role.guards";

interface CreateTournamentCounterOfferDto {
  proposedPricePKR: number;
  proposedStartTime: string;
  proposedEndTime: string;
  message?: string;
}

@Controller("tournament/player")
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.PLAYER)
export class PlayerTournamentController {
  constructor(
    private readonly tournamentService: TournamentService,
  ) {}

  @Get("available")
  async getAvailableTournamentPackages() {
    return this.tournamentService.getAvailableTournamentPackages();
  }

  @Get("available/:id")
  async getAvailableTournamentPackage(
    @Session() session: any,
    @Param("id") id: string,
  ) {
    return this.tournamentService.getAvailableTournamentPackage(
      session.user.id,
      id,
    );
  }

  @Post("available/:id/counter-offer")
  async createCounterOffer(
    @Session() session: any,
    @Param("id") id: string,
    @Body() body: CreateTournamentCounterOfferDto,
  ) {
    return this.tournamentService.createTournamentCounterOffer(
      session.user.id,
      id,
      body,
    );
  }

  // "My Tournament Offers"
  @Get("offers")
  async getMyOffers(@Session() session: any) {
    return this.tournamentService.getPlayerOffers(session.user.id);
  }

  // Tournament notices for the notification bell
  @Get("notifications")
  async getNotifications(@Session() session: any) {
    return this.tournamentService.getPlayerNotifications(
      session.user.id,
    );
  }

  // Mark rejected/expired notices as read: { offerIds: string[] }
  @Post("notifications/seen")
  async markNotificationsSeen(
    @Session() session: any,
    @Body() body: { offerIds?: string[] },
  ) {
    return this.tournamentService.markNotificationsSeen(
      session.user.id,
      body?.offerIds,
    );
  }

  // Simulated payment for an accepted offer (1-hour deadline)
  // Body (optional): { usePoints: true } to use reward points.
  @Post("bookings/:id/pay")
  async payTournamentBooking(
    @Session() session: any,
    @Param("id") id: string,
    @Body() body: { usePoints?: boolean },
  ) {
    return this.tournamentService.payTournamentBooking(
      session.user.id,
      id,
      { usePoints: body?.usePoints === true },
    );
  }
}
