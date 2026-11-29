import assert from 'node:assert/strict';
import test from 'node:test';

import { formatMove, localizeSan } from './notation.ts';

const MOVE = { san: 'Nf3', uci: 'g1f3' };

test('нотация SAN и UCI берётся из хода', () => {
  assert.equal(formatMove(MOVE, 'san'), 'Nf3');
  assert.equal(formatMove(MOVE, 'uci'), 'g1f3');
});

test('превращение и шах сохраняются в обеих нотациях', () => {
  const promotion = { san: 'e8=Q+', uci: 'e7e8q' };
  assert.equal(formatMove(promotion, 'san'), 'e8=Q+');
  assert.equal(formatMove(promotion, 'uci'), 'e7e8q');
});

test('русская нотация заменяет фигуры, не трогая поля и рокировку', () => {
  assert.equal(localizeSan('Nf3', true), 'Кf3');
  assert.equal(localizeSan('e8=Q+', true), 'e8=Ф+');
  assert.equal(localizeSan('Nbd2', true), 'Кbd2');
  assert.equal(localizeSan('O-O', true), 'O-O');
  assert.equal(localizeSan('Nf3', false), 'Nf3');
});

test('formatMove учитывает русскую нотацию только для SAN', () => {
  assert.equal(formatMove(MOVE, 'san', true), 'Кf3');
  assert.equal(formatMove(MOVE, 'uci', true), 'g1f3');
});
