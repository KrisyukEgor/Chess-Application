import { Module } from '@nestjs/common';

import { AuthModule } from '@/auth';
import { GAME_REPOSITORY, GameService } from '@/game/application';
import { PrismaGameRepository } from '@/game/infrastructure';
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
  ],
  exports: [GameService],
})
export class GameModule {}
