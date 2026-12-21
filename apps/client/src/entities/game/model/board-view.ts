import type { Color, GameStateDto, MoveDto, Piece, PieceType, Square } from '@chess/shared';
import { Chess } from 'chess.js';

const FILES = 'abcdefgh';
const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PIECE_VALUES: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const CAPTURE_ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];

export const PIECE_GLYPH: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_NAMES: Record<string, Record<PieceType, string>> = {
  ru: { k: 'король', q: 'ферзь', r: 'ладья', b: 'слон', n: 'конь', p: 'пешка' },
  en: { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' },
};
const COLOR_NAMES: Record<string, Record<Color, string>> = {
  ru: { w: 'белая', b: 'чёрная' },
  en: { w: 'white', b: 'black' },
};
const EMPTY_SQUARE: Record<string, string> = { ru: 'пусто', en: 'empty' };
const STATE_NAMES: Record<string, Record<SquareFlag, string>> = {
  ru: {
    selected: 'выбрано',
    target: 'ход доступен',
    illegal: 'ход недоступен',
    last: 'последний ход',
    check: 'шах',
    premove: 'премув',
  },
  en: {
    selected: 'selected',
    target: 'legal move',
    illegal: 'illegal move',
    last: 'last move',
    check: 'check',
    premove: 'premove',
  },
};

export interface SquareState {
  piece: Piece | null;
  selected?: boolean;
  target?: boolean;
  illegal?: boolean;
  last?: boolean;
  check?: boolean;
  premove?: boolean;
}
type SquareFlag = Exclude<keyof SquareState, 'piece'>;

export function squareAriaLabel(square: Square, state: SquareState, locale: string): string {
  const colors = COLOR_NAMES[locale] ?? COLOR_NAMES.ru;
  const names = PIECE_NAMES[locale] ?? PIECE_NAMES.ru;
  const flags = STATE_NAMES[locale] ?? STATE_NAMES.ru;
  const piece = state.piece
    ? `${colors[state.piece.color]} ${names[state.piece.type]}`
    : (EMPTY_SQUARE[locale] ?? EMPTY_SQUARE.ru);
  const parts = [square, piece];
  for (const flag of Object.keys(flags) as SquareFlag[]) {
    if (state[flag]) parts.push(flags[flag]);
  }
  return parts.join(', ');
}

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

export function squareName(index: number): Square {
  const row = Math.floor(index / 8);
  const column = index % 8;
  return `${FILES[column]}${8 - row}` as Square;
}

function pieceCounts(fen: string): Record<Color, Record<PieceType, number>> {
  const counts: Record<Color, Record<PieceType, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };
  for (const piece of parseBoard(fen)) {
    if (piece) counts[piece.color][piece.type] += 1;
  }
  return counts;
}

export function capturedPieces(
  moves: ReadonlyArray<Pick<MoveDto, 'halfmove' | 'fenAfter'>>,
): Record<Color, PieceType[]> {
  const captured: Record<Color, PieceType[]> = { w: [], b: [] };
  let previousFen = STARTING_FEN;

  for (const move of moves) {
    const mover: Color = move.halfmove % 2 === 1 ? 'w' : 'b';
    const opponent: Color = mover === 'w' ? 'b' : 'w';
    const before = pieceCounts(previousFen)[opponent];
    const after = pieceCounts(move.fenAfter)[opponent];
    for (const type of CAPTURE_ORDER) {
      for (let lost = before[type] - after[type]; lost > 0; lost -= 1) {
        captured[mover].push(type);
      }
    }
    previousFen = move.fenAfter;
  }

  for (const color of ['w', 'b'] as const) {
    captured[color].sort((a, b) => PIECE_VALUES[b] - PIECE_VALUES[a]);
  }
  return captured;
}

export function materialBalance(fen: string): number {
  return parseBoard(fen).reduce((balance, piece) => {
    if (!piece) return balance;
    return balance + (piece.color === 'w' ? 1 : -1) * PIECE_VALUES[piece.type];
  }, 0);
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
  return index < 0 ? null : squareName(index);
}

export function lastMoveColor(moves: ReadonlyArray<Pick<MoveDto, 'halfmove'>>): Color | null {
  const last = moves.at(-1);
  return last ? (last.halfmove % 2 === 1 ? 'w' : 'b') : null;
}

export function formatClock(ms: number | undefined): string {
  if (ms === undefined) return '—';
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export interface ClockAnchor {
  localAt: number;
  rttMs?: number;
}

// Клиент показывает часы, но не принимает решения о просрочке — сервер авторитетен.
export function remainingMs(
  state: GameStateDto,
  color: Color,
  now: number,
  anchor?: ClockAnchor,
): number | undefined {
  const base = color === 'w' ? state.whiteTimeMs : state.blackTimeMs;
  if (base === undefined) return undefined;
  if (state.status !== 'in_progress' || state.turn !== color) return base;

  if (!anchor) {
    const serverAt = Date.parse(state.serverTime);
    return Math.max(0, base - (Number.isFinite(serverAt) ? Math.max(0, now - serverAt) : 0));
  }
  // serverTime — метка сервера, localAt — метка получения того же состояния у клиента.
  const latency = Math.max(0, anchor.rttMs ?? 0) / 2;
  return Math.max(0, base - latency - Math.max(0, now - anchor.localAt));
}
