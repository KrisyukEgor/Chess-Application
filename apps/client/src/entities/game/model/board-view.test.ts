import assert from 'node:assert/strict';
import test from 'node:test';

import type { GameStateDto } from '@chess/shared';

import {
  capturedPieces,
  formatClock,
  isLegalMove,
  lastMoveColor,
  legalTargets,
  materialBalance,
  parseBoard,
  remainingMs,
  squareAriaLabel,
  squareName,
} from './board-view.ts';

const INITIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('FEN разбирается в 64 клетки и точные фигуры', () => {
  const board = parseBoard(INITIAL);
  assert.equal(board.length, 64);
  assert.deepEqual(board[4], { color: 'b', type: 'k' });
  assert.deepEqual(board[0], { color: 'b', type: 'r' });
  assert.deepEqual(board[60], { color: 'w', type: 'k' });
  assert.deepEqual(board[8], { color: 'b', type: 'p' });
});

test('координаты квадрата не зависят от ориентации доски', () => {
  assert.equal(squareName(0), 'a8');
  assert.equal(squareName(63), 'h1');
  assert.equal(squareName(60), 'e1');
});

test('доступные ходы считаются из FEN', () => {
  assert.deepEqual(legalTargets(INITIAL, 'e2').sort(), ['e3', 'e4']);
  assert.equal(isLegalMove(INITIAL, 'e2', 'e4'), true);
  assert.equal(isLegalMove(INITIAL, 'e2', 'e5'), false);
});

test('часы идут только у стороны, которая сейчас думает', () => {
  const state = {
    fen: INITIAL,
    turn: 'w',
    status: 'in_progress',
    whiteTimeMs: 300_000,
    blackTimeMs: 180_000,
    serverTime: '2026-11-28T12:00:00.000Z',
  } as GameStateDto;
  const now = Date.parse(state.serverTime) + 1_000;

  assert.equal(remainingMs(state, 'w', now), 299_000);
  assert.equal(remainingMs(state, 'b', now), 180_000);
  assert.equal(formatClock(59_500), '1:00');
  assert.equal(formatClock(undefined), '—');
});

test('часы идут от локальной метки получения состояния, а не от serverTime', () => {
  const state = {
    fen: INITIAL,
    turn: 'w',
    status: 'in_progress',
    whiteTimeMs: 300_000,
    serverTime: '2026-11-28T12:00:00.000Z',
  } as GameStateDto;
  const receivedAt = Date.parse(state.serverTime) + 30_000;

  assert.equal(remainingMs(state, 'w', receivedAt, { localAt: receivedAt }), 300_000);
  assert.equal(remainingMs(state, 'w', receivedAt + 1_000, { localAt: receivedAt }), 299_000);
});

test('половина RTT вычитается один раз в момент получения состояния', () => {
  const state = {
    fen: INITIAL,
    turn: 'w',
    status: 'in_progress',
    whiteTimeMs: 300_000,
    serverTime: '2026-11-28T12:00:00.000Z',
  } as GameStateDto;
  const receivedAt = Date.parse(state.serverTime) + 30_000;

  assert.equal(
    remainingMs(state, 'w', receivedAt, { localAt: receivedAt, rttMs: 200 }),
    299_900,
  );
});

test('цвет последнего хода определяется по halfmove', () => {
  assert.equal(lastMoveColor([]), null);
  assert.equal(lastMoveColor([{ halfmove: 1 }]), 'w');
  assert.equal(lastMoveColor([{ halfmove: 1 }, { halfmove: 2 }]), 'b');
  assert.equal(lastMoveColor([{ halfmove: 1 }, { halfmove: 2 }, { halfmove: 3 }]), 'w');
});

test('взятые фигуры считаются по FEN после каждого хода', () => {
  const moves = [
    { halfmove: 1, fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1' },
    { halfmove: 2, fenAfter: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' },
    { halfmove: 3, fenAfter: 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3' },
  ];
  const captured = capturedPieces(moves);
  assert.deepEqual(captured.w, ['p']);
  assert.deepEqual(captured.b, []);
  assert.equal(materialBalance(moves[2].fenAfter), 1);
  assert.equal(materialBalance(moves[0].fenAfter), 0);
});

test('подпись клетки содержит фигуру и состояния хода', () => {
  assert.equal(
    squareAriaLabel('e4', { piece: { color: 'w', type: 'p' }, selected: true, last: true }, 'ru'),
    'e4, белая пешка, выбрано, последний ход',
  );
  assert.equal(squareAriaLabel('e4', { piece: null }, 'en'), 'e4, empty');
  assert.equal(
    squareAriaLabel('e1', { piece: { color: 'w', type: 'k' }, check: true }, 'en'),
    'e1, white king, check',
  );
});
