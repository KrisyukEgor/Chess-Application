import { useQuery } from '@tanstack/react-query';

import { getRoom } from '@/entities/room/api/rooms';
import { roomKeys } from '@/entities/room/model/query-keys';

export function useRoom(id: string | undefined) {
  return useQuery({
    queryKey: roomKeys.detail(id ?? ''),
    queryFn: ({ signal }) => getRoom(id!, signal),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === 'waiting' ? 2000 : false),
  });
}
