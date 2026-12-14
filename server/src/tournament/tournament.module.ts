
import { Module } from "@nestjs/common";

import { TournamentController } from "./tournament.controller";
import { PlayerTournamentController } from "./player-tournament.controller";
import { TournamentService } from "./tournament.service";

import { PrismaModule } from "../prisma/prisma.module";
import { RewardsModule } from "../rewards/rewards.module";

@Module({
  imports: [PrismaModule, RewardsModule],
  controllers: [
    TournamentController,
    PlayerTournamentController,
  ],
  providers: [TournamentService],
  exports: [TournamentService],
})
export class TournamentModule {}
