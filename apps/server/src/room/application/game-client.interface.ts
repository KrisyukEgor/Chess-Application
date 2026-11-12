export interface StartGameResult {
  gameId: string;
}

export interface IGameClient {
  createGameWithPlayers(whitePlayerId: string, blackPlayerId: string): Promise<StartGameResult>;
}

