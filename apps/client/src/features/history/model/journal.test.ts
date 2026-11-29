import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GameHistoryItemDto } from '@chess/shared';

import { groupByMonth, parseListParams, serializeListParams, shortDate } from './journal.ts';

function item(id: string, startedAt?: string): GameHistoryItemDto {
  return {
    id,
    whitePlayerId: 'w',
    winner: 'w',
    result: 'win',
    myColor: 'w',
    isImported: false,
    plies: 0,
    startedAt,
  };
}

test('URL-параметры журнала фильтруют неизвестные значения и сохраняют страницу', () => {
  const parsed = parseListParams('page=3&result=win&category=blitz&color=b&from=2026-01-01&junk=1');
  assert.deepEqual(parsed, {
    page: 3,
    result: 'win',
    category: 'blitz',
    color: 'b',
    from: '2026-01-01',
  });
  assert.equal(serializeListParams(parsed), 'page=3&result=win&category=blitz&color=b&from=2026-01-01');
  assert.equal(serializeListParams(parseListParams('page=1&result=draw&result=win')), 'result=draw');
});

test('записи группируются по месяцам в порядке появления, без даты — отдельной группой', () => {
  const groups = groupByMonth(
    [item('a', '2026-03-14T10:00:00Z'), item('b'), item('c', '2026-03-02T10:00:00Z')],
    'ru-RU',
    'Без даты',
  );
  assert.deepEqual(
    groups.map((group) => [group.label, group.items.map((entry) => entry.id)]),
    [
      ['март 2026 г.', ['a', 'c']],
      ['Без даты', ['b']],
    ],
  );
  assert.equal(shortDate('2026-03-14T10:00:00Z'), '03.14');
  assert.equal(shortDate(), '—');
});
