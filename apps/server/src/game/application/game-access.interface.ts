export interface IGameAccessClient {
  canAccess(gameId: string, userId: string): Promise<boolean>;
}
