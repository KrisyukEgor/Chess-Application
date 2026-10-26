import { Module } from '@nestjs/common';

import { GAME_REPOSITORY, GameService } from '@/game/application';
import { InMemoryGameRepository } from '@/game/infrastructure';
import { GameController, GameGateway } from '@/game/presentation';

@Module({
  controllers: [GameController],
  providers: [
    GameService,
    GameGateway,
    {
      provide: GAME_REPOSITORY,
      useClass: InMemoryGameRepository,
    },
  ],
  exports: [GameService],
})
export class GameModule {}
