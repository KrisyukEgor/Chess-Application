import { Injectable } from '@nestjs/common';

import { GameService } from '@/game/application';
import { IGameClient, StartGameResult } from '@/room/application/game-client.interface';

@Injectable()
export class MonolithGameClient implements IGameClient {
  constructor(private readonly gameService: GameService) {}

  public async createGameWithPlayers(whitePlayerId: string, blackPlayerId: string): Promise<StartGameResult> {
    const game = await this.gameService.createGame(whitePlayerId, 'w');
    await this.gameService.joinGame(game.id, blackPlayerId);
    return { gameId: game.id };
  }
}

