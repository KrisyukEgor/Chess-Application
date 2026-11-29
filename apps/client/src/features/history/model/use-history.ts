import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getGameHistory,
  getHistory,
  type HistoryListParams,
  importPgn,
} from '@/entities/history';

export const historyKey = (params: HistoryListParams) => ['history', params] as const;
export const gameHistoryKey = (id: string) => ['game-history', id] as const;

export function useHistory(params: HistoryListParams) {
  return useQuery({
    queryKey: historyKey(params),
    queryFn: () => getHistory(params),
  });
}

export function useGameHistory(id: string) {
  return useQuery({
    queryKey: gameHistoryKey(id),
    queryFn: () => getGameHistory(id),
    enabled: Boolean(id),
  });
}

export function useImportPgn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importPgn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['history'] }),
  });
}
