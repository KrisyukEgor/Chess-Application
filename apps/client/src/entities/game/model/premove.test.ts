import assert from 'node:assert/strict';
import test from 'node:test';

import { decidePremove, isPremovePlayable, type Premove, premoveTargets } from './premove.ts';

const INITIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BLACK_TO_MOVE = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

test('premove строится по фигуре и геометрии своей стороны', () => {
  assert.deepEqual(premoveTargets(INITIAL, 'b', 'e7').sort(), ['e5', 'e6']);
  assert.deepEqual(premoveTargets(INITIAL, 'b', 'e2'), []);
  assert.equal(isPremovePlayable(INITIAL, 'b', { from: 'e7', to: 'e5' }), true);
  assert.equal(isPremovePlayable(BLACK_TO_MOVE, 'b', { from: 'e7', to: 'e5' }), true);
  assert.equal(isPremovePlayable(INITIAL, 'b', { from: 'e7', to: 'e4' }), false);
});

test('premove не переживает пропажу фигуры или перекрытие пути', () => {
  const move: Premove = { from: 'g1', to: 'f3' };
  const withoutKnight = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKB1R w KQkq - 1 1';
  const blocked = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 1 1';

  assert.equal(isPremovePlayable(INITIAL, 'w', move), true);
  assert.equal(isPremovePlayable(withoutKnight, 'w', move), false);
  assert.equal(isPremovePlayable(blocked, 'w', move), false);
});

test('premove использует поле взятия на проходе из FEN', () => {
  const withEnPassant = '8/8/8/8/3pP3/8/8/K6k b - e3 0 2';

  assert.deepEqual(premoveTargets(withEnPassant, 'b', 'd4').sort(), ['d3', 'e3']);
  assert.equal(isPremovePlayable(withEnPassant, 'b', { from: 'd4', to: 'e3' }), true);
});

test('очередь ждёт свой ход и отправляет premove один раз', () => {
  const move: Premove = { from: 'e2', to: 'e4' };
  const opponentTurn = { id: 'g1', fen: INITIAL, turn: 'b' as const, status: 'in_progress' as const };
  const myTurn = { ...opponentTurn, turn: 'w' as const };

  assert.deepEqual(decidePremove(move, opponentTurn, 'w', true, 'g1'), {
    pending: move,
    send: null,
  });
  assert.deepEqual(decidePremove(move, myTurn, 'w', false, 'g1'), {
    pending: move,
    send: null,
  });
  assert.deepEqual(decidePremove(move, myTurn, 'w', true, 'g1'), {
    pending: null,
    send: move,
  });
});

test('premove сбрасывается при смене партии и при завершении', () => {
  const move: Premove = { from: 'e2', to: 'e4' };
  const state = { id: 'g2', fen: INITIAL, turn: 'b' as const, status: 'in_progress' as const };
  const finished = { ...state, status: 'finished' as const };

  assert.deepEqual(decidePremove(move, state, 'w', true, 'g1'), { pending: null, send: null });
  assert.deepEqual(decidePremove(move, finished, 'w', true, 'g2'), { pending: null, send: null });
  assert.deepEqual(decidePremove(null, state, 'w', true, 'g2'), { pending: null, send: null });
});
