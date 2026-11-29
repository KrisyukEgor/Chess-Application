import type { GameHistoryItemDto } from '@chess/shared';

export interface IHistoryClient {
  listWithOpponent(viewerId: string, opponentId: string): Promise<GameHistoryItemDto[]>;
}
