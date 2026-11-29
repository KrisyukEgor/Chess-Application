import type { Color, GameStateDto, Square } from '@chess/shared';

import { legalTargets, pieceAt } from './board-view.ts';

export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface Premove {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
}

export interface PremoveDecision {
  pending: Premove | null;
  send: Premove | null;
}

// chess.js отдаёт ходы только для стороны в ходу, поэтому на время проверки подменяем её.
function asTurn(fen: string, color: Color): string {
  const [placement, , castling = '-', enPassant = '-'] = fen.split(' ');
  return `${placement} ${color} ${castling} ${enPassant} 0 1`;
}

export function premoveTargets(fen: string, color: Color, from: Square): Square[] {
  const piece = pieceAt(fen, from);
  if (piece?.color !== color) return [];
  return legalTargets(asTurn(fen, color), from);
}

export function isPremovePlayable(fen: string, color: Color, move: Premove): boolean {
  return premoveTargets(fen, color, move.from).includes(move.to);
}

export function decidePremove(
  pending: Premove | null,
  state: Pick<GameStateDto, 'id' | 'fen' | 'turn' | 'status'>,
  myColor: Color | null,
  connected: boolean,
  gameId: string,
): PremoveDecision {
  const drop: PremoveDecision = { pending: null, send: null };
  if (!pending || !myColor || state.id !== gameId || state.status !== 'in_progress') {
    return drop;
  }
  if (!isPremovePlayable(state.fen, myColor, pending)) return drop;
  if (state.turn !== myColor || !connected) return { pending, send: null };
  return { pending: null, send: pending };
}
