import { Module } from '@nestjs/common';

import { GAME_REPOSITORY, GameService } from '@/game/application';
import { PrismaGameRepository } from '@/game/infrastructure';
import { GameController, GameGateway } from '@/game/presentation';

@Module({
  controllers: [GameController],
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
