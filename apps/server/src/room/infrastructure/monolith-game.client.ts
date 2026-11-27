import { Injectable } from '@nestjs/common';

import { GameService } from '@/game';
import { TimeControl } from '@/game/domain';
import {
  GameClientGameOptions,
  IGameClient,
  StartGameResult,
} from '@/room/application/game-client.interface';

@Injectable()
export class MonolithGameClient implements IGameClient {
  constructor(private readonly gameService: GameService) {}

  public async createGameWithPlayers(
    whitePlayerId: string,
    blackPlayerId: string,
    options: GameClientGameOptions,
  ): Promise<StartGameResult> {
    const game = await this.gameService.createGameBetween(
      whitePlayerId,
      blackPlayerId,
      {
        rated: options.rated,
        timeControl: options.timeControl
          ? TimeControl.create({
              minutes: options.timeControl.minutes,
              incrementSeconds: options.timeControl.incrementSeconds,
            })
          : undefined,
      },
    );
    return { gameId: game.id };
  }

  public async isGameFinished(gameId: string): Promise<boolean> {
    const game = await this.gameService.getGame(gameId);
    return game.status === 'finished';
  }
}
