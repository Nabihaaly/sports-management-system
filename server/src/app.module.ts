
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { playerDashboardModule } from './playerDashboard/playerDashboard.module';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { auth } from './lib/auth';
import { AuthController } from './auth/auth.controller';
import { AuthapiService } from './auth/auth.service';
import { AuthApiModule } from './auth/auth.module';
import { VenueApplicationModule } from './venue-application/venue-application.module';
import { CourtModule } from './court/court.module';
import { PlayerProfileModule } from './player-profile/player-profile.module';
import { AdminModule } from './admin/admin.module';
import { FriendService } from './friend/friend.service';
import { FriendController } from './friend/friend.controller';
import { FriendModule } from './friend/friend.module';
import { MatchwithPlayersController } from './matchwith-players/matchwith-players.controller';
import { MatchwithPlayersModule } from './matchwith-players/matchwith-players.module';
import { StorageService } from './storage/storage.service';
import { StorageModule } from './storage/storage.module';
import { ReviewsModule } from './reviews/reviews.module';
import { LiveModule } from './live/live.module';
import { TournamentController } from './tournament/tournament.controller';
import { TournamentModule } from './tournament/tournament.module';
import { PlayerTournamentController } from './tournament/player-tournament.controller';
import { RewardsModule } from './rewards/rewards.module';
import { ChatModule } from './chat/chat.module';
import { FavoritesModule } from './favorites/favorites.module';
import { PaymentsModule } from './payments/payments.module';

@Module({
  imports: [
    PrismaModule,
    playerDashboardModule,
    AuthModule.forRoot({ auth }),
    AuthApiModule,
    VenueApplicationModule,
    CourtModule,
    PlayerProfileModule,
    AdminModule,
    FriendModule,
    MatchwithPlayersModule,
    StorageModule,
    ReviewsModule,
    LiveModule,
    TournamentModule,
    RewardsModule,
    ChatModule,
    FavoritesModule,
    PaymentsModule,
  ],
  controllers: [AppController, AuthController, FriendController, MatchwithPlayersController, TournamentController, PlayerTournamentController],
  providers: [AppService, AuthapiService, FriendService],
})
export class AppModule {}
