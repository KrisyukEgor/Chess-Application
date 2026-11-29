import { Module } from '@nestjs/common';

import { AuthModule } from '@/auth';
import {
  GAME_ACCESS_CLIENT,
  GAME_REPOSITORY,
  GameService,
} from '@/game/application';
import { MonolithGameAccessClient, PrismaGameRepository } from '@/game/infrastructure';
import { GameGateway } from '@/game/presentation';

@Module({
  imports: [AuthModule],
  providers: [
    GameService,
    GameGateway,
    {
      provide: GAME_REPOSITORY,
      useClass: PrismaGameRepository,
    },
    {
      provide: GAME_ACCESS_CLIENT,
      useClass: MonolithGameAccessClient,
    },
  ],
  exports: [GameService],
})
export class GameModule {}
