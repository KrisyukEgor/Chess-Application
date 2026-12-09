import type { HistoryListParams } from '@/entities/history/api/history';

export const historyKeys = {
  all: ['history'] as const,
  list: (params: HistoryListParams) => ['history', params] as const,
  pages: (params: HistoryListParams) => ['history', params, 'pages'] as const,
  detail: (id: string) => ['game-history', id] as const,
} as const;

export const historyKey = historyKeys.list;
export const gameHistoryKey = historyKeys.detail;
