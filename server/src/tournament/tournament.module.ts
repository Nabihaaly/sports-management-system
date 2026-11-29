
import { Module } from "@nestjs/common";

import { TournamentController } from "./tournament.controller";
import { PlayerTournamentController } from "./player-tournament.controller";
import { TournamentService } from "./tournament.service";

import { PrismaModule } from "../prisma/prisma.module";

@Module({
  imports: [PrismaModule],
  controllers: [
    TournamentController,
    PlayerTournamentController,
  ],
  providers: [TournamentService],
  exports: [TournamentService],
})
export class TournamentModule {}
