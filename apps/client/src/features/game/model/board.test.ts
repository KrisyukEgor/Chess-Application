import assert from 'node:assert/strict';
import test from 'node:test';

import type { GameStateDto } from '@chess/shared';

import {
  formatClock,
  isLegalMove,
  legalTargets,
  parseBoard,
  remainingMs,
  squareName,
} from './board.ts';

const INITIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('FEN разбирается в 64 клетки и точные фигуры', () => {
  const board = parseBoard(INITIAL);
  assert.equal(board.length, 64);
  assert.deepEqual(board[4], { color: 'b', type: 'k' });
  assert.deepEqual(board[0], { color: 'b', type: 'r' });
  assert.deepEqual(board[60], { color: 'w', type: 'k' });
  assert.deepEqual(board[8], { color: 'b', type: 'p' });
});

test('координаты переворачиваются вместе с доской', () => {
  assert.equal(squareName(0, false), 'a8');
  assert.equal(squareName(0, true), 'h1');
  assert.equal(squareName(63, true), 'a8');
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
