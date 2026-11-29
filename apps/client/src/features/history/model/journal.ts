import type { GameHistoryItemDto } from '@chess/shared';

import type { HistoryListParams } from '@/entities/history';

export function parseListParams(search: string): HistoryListParams {
  const source = new URLSearchParams(search);
  const params: HistoryListParams = {};
  const page = Number(source.get('page'));
  if (Number.isInteger(page) && page > 1) params.page = page;

  const result = source.get('result');
  if (result === 'win' || result === 'loss' || result === 'draw') params.result = result;

  const category = source.get('category');
  if (category === 'bullet' || category === 'blitz' || category === 'rapid') params.category = category;

  const color = source.get('color');
  if (color === 'w' || color === 'b') params.color = color;

  for (const key of ['opponent', 'from', 'to'] as const) {
    const value = source.get(key);
    if (value) params[key] = value;
  }
  return params;
}

export function serializeListParams(params: HistoryListParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && !(key === 'page' && value === 1)) {
      search.set(key, String(value));
    }
  }
  return search.toString();
}

export interface MonthGroup {
  key: string;
  label: string;
  items: GameHistoryItemDto[];
}

export function groupByMonth(
  items: GameHistoryItemDto[],
  locale: string,
  undatedLabel: string,
): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const item of items) {
    const key = item.startedAt?.slice(0, 7) ?? '';
    let group = groups.find((entry) => entry.key === key);
    if (!group) {
      const label = key
        ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
            new Date(`${key}-01T00:00:00`),
          )
        : undatedLabel;
      group = { key, label, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

export function shortDate(iso?: string): string {
  return iso ? iso.slice(5, 10).replace('-', '.') : '—';
}
