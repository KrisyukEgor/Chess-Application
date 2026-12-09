import type {
  GameHistoryDetailDto,
  GameHistoryPageDto,
  GameImportResultDto,
} from '@chess/shared';

import { apiRequest, apiRequestText } from '@/shared/api';

export interface HistoryListParams {
  page?: number;
  result?: 'win' | 'loss' | 'draw';
  from?: string;
  to?: string;
  color?: 'w' | 'b';
  opponent?: string;
  category?: 'bullet' | 'blitz' | 'rapid';
}

function query(params: HistoryListParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const result = search.toString();
  return result ? `?${result}` : '';
}

export function getHistory(
  params: HistoryListParams = {},
  signal?: AbortSignal,
): Promise<GameHistoryPageDto> {
  return apiRequest<GameHistoryPageDto>(`/games${query(params)}`, { signal });
}

export function getGameHistory(id: string, signal?: AbortSignal): Promise<GameHistoryDetailDto> {
  return apiRequest<GameHistoryDetailDto>(`/games/${id}`, { signal });
}

export function exportPgn(id: string): Promise<string> {
  return apiRequestText(`/games/${id}/pgn`);
}

export function exportAllPgn(
  params: HistoryListParams = {},
  signal?: AbortSignal,
): Promise<string> {
  return apiRequestText(`/games/export${query(params)}`, { signal });
}

export function importPgn(pgn: string): Promise<GameImportResultDto> {
  return apiRequest<GameImportResultDto>('/games/import', {
    method: 'POST',
    body: JSON.stringify({ pgn }),
  });
}
