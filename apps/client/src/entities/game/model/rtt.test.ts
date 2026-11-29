import assert from 'node:assert/strict';
import test from 'node:test';

import { RttTracker } from './rtt.ts';

test('Измеряет RTT по метке pong', () => {
  const tracker = new RttTracker();
  tracker.update(1000, 1120);

  assert.equal(tracker.get(), 120);
});

test('Клампит зависшую сеть до 400 мс', () => {
  const tracker = new RttTracker();
  tracker.update(1000, 12000);

  assert.equal(tracker.get(), 400);
});

test('Не возвращает отрицательный RTT', () => {
  const tracker = new RttTracker();
  tracker.update(1000, 900);

  assert.equal(tracker.get(), 0);
});

test('Сбрасывает измерение при отключении или новой игре', () => {
  const tracker = new RttTracker();
  tracker.update(1000, 1050);
  assert.equal(tracker.get(), 50);

  tracker.reset();

  assert.equal(tracker.get(), 0);
});
