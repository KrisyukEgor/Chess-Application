import { TimeControlDto } from '@chess/shared';

export interface StartGameResult {
  gameId: string;
}

export interface GameClientGameOptions {
  timeControl?: TimeControlDto;
}

export interface IGameClient {
  createGameWithPlayers(
    whitePlayerId: string,
    blackPlayerId: string,
    options: GameClientGameOptions,
  ): Promise<StartGameResult>;

  isGameFinished(gameId: string): Promise<boolean>;
}
