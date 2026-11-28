import type { Color, GameCategory, GameResult } from '@chess/shared';

export interface HistoryFilters {
  page: number;
  limit: number;
  result?: GameResult;
  from?: Date;
  to?: Date;
  color?: Color;
  opponentId?: string;
  category?: GameCategory;
  rated?: boolean;
}

export function viewerColor(
  whitePlayerId: string,
  blackPlayerId: string | undefined,
  viewerId: string,
): Color | undefined {
  if (whitePlayerId === viewerId) return 'w';
  if (blackPlayerId === viewerId) return 'b';
  return undefined;
}

export function gameResult(winner: string | null, myColor: Color): GameResult {
  if (winner === 'draw') return 'draw';
  if (!winner) return 'loss';
  return winner === myColor ? 'win' : 'loss';
}
