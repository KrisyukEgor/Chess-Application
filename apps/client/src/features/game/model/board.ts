import type { Color, GameStateDto, Piece, PieceType, Square } from '@chess/shared';
import { Chess } from 'chess.js';

const FILES = 'abcdefgh';

export const PIECE_GLYPH: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export function parseBoard(fen: string): Array<Piece | null> {
  const [placement] = fen.split(' ');
  const squares: Array<Piece | null> = [];

  for (const row of placement.split('/')) {
    for (const char of row) {
      if (/\d/.test(char)) {
        for (let empty = 0; empty < Number(char); empty += 1) squares.push(null);
      } else {
        squares.push({
          color: char === char.toUpperCase() ? 'w' : 'b',
          type: char.toLowerCase() as PieceType,
        });
      }
    }
  }

  return squares;
}

export function squareName(index: number, flipped: boolean): Square {
  const row = Math.floor(index / 8);
  const column = index % 8;
  const rank = flipped ? row + 1 : 8 - row;
  const file = FILES[flipped ? 7 - column : column];
  return `${file}${rank}` as Square;
}

export function pieceAt(fen: string, square: Square): Piece | null {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  return parseBoard(fen)[(8 - rank) * 8 + file] ?? null;
}

export function legalTargets(fen: string, from: Square): Square[] {
  return new Chess(fen)
    .moves({ square: from, verbose: true })
    .map((move) => move.to as Square);
}

export function isLegalMove(fen: string, from: Square, to: Square): boolean {
  return new Chess(fen)
    .moves({ square: from, verbose: true })
    .some((move) => move.to === to);
}

export function kingSquare(fen: string, color: Color): Square | null {
  const index = parseBoard(fen).findIndex(
    (piece) => piece?.type === 'k' && piece.color === color,
  );
  return index < 0 ? null : squareName(index, false);
}

export function formatClock(ms: number | undefined): string {
  if (ms === undefined) return '—';
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// Клиент показывает часы, но не принимает решения о просрочке — сервер авторитетен.
export function remainingMs(state: GameStateDto, color: Color, now: number): number | undefined {
  const base = color === 'w' ? state.whiteTimeMs : state.blackTimeMs;
  if (base === undefined) return undefined;
  if (state.status !== 'in_progress' || state.turn !== color) return base;

  const anchor = Date.parse(state.serverTime);
  const elapsed = Number.isFinite(anchor) ? Math.max(0, now - anchor) : 0;
  return Math.max(0, base - elapsed);
}
