import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "@thallesp/nestjs-better-auth";

import { TournamentService } from "./tournament.service";

import { Roles } from "../common/decorators/role.decorators";
import { RolesGuard } from "../common/guards/role.guards";

import { Role } from "@prisma/client";

@Controller("tournament")
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.OWNER)
export class TournamentController {
  constructor(
    private readonly tournamentService: TournamentService
  ) {}

  @Get("owner/venues")
  async getOwnerVenues(@Req() req: any) {
    return this.tournamentService.getOwnerVenues(req.user.id);
  }

  @Post()
  async createTournamentPackage(
    @Req() req: any,
    @Body() body: any
  ) {
    return this.tournamentService.createTournamentPackage(
      req.user.id,
      body
    );
  }

  // Get all packages belonging to the logged-in owner
  @Get("owner/packages")
  async getOwnerTournamentPackages(@Req() req: any) {
    return this.tournamentService.getOwnerTournamentPackages(
      req.user.id
    );
  }

  // Get one package for editing
  @Get("owner/packages/:id")
  async getOwnerTournamentPackage(
    @Req() req: any,
    @Param("id") id: string
  ) {
    return this.tournamentService.getOwnerTournamentPackage(
      req.user.id,
      id
    );
  }

  // All counter-offers received on this owner's packages
  @Get("owner/offers")
  async getOwnerCounterOffers(@Req() req: any) {
    return this.tournamentService.getOwnerCounterOffers(req.user.id);
  }

  // Accept an offer. Send { overrideBookingIds } only after the owner
  // confirmed the conflict dialog.
  @Post("owner/offers/:id/accept")
  async acceptCounterOffer(
    @Req() req: any,
    @Param("id") id: string,
    @Body() body: { overrideBookingIds?: string[] },
  ) {
    return this.tournamentService.acceptCounterOffer(
      req.user.id,
      id,
      body ?? {},
    );
  }

  @Post("owner/offers/:id/reject")
  async rejectCounterOffer(
    @Req() req: any,
    @Param("id") id: string,
  ) {
    return this.tournamentService.rejectCounterOffer(req.user.id, id);
  }

  // Update an existing package
  @Patch(":id")
  async updateTournamentPackage(
    @Req() req: any,
    @Param("id") id: string,
    @Body() body: any
  ) {
    return this.tournamentService.updateTournamentPackage(
      req.user.id,
      id,
      body
    );
  }
}