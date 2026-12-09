import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getGameHistory,
  getHistory,
  historyKeys,
  type HistoryListParams,
  importPgn,
} from '@/entities/history';

export function useHistory(params: HistoryListParams) {
  return useQuery({
    queryKey: historyKeys.list(params),
    queryFn: ({ signal }) => getHistory(params, signal),
  });
}

export function useHistoryPages(params: HistoryListParams) {
  return useInfiniteQuery({
    queryKey: historyKeys.pages(params),
    queryFn: ({ pageParam, signal }) => getHistory({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });
}

export function useGameHistory(id: string) {
  return useQuery({
    queryKey: historyKeys.detail(id),
    queryFn: ({ signal }) => getGameHistory(id, signal),
    enabled: Boolean(id),
  });
}

export function useImportPgn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importPgn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: historyKeys.all }),
  });
}
