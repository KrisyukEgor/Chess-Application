import { useQuery } from '@tanstack/react-query';

import { getRoom } from '@/entities/room/api/rooms';

export const roomKey = (id: string) => ['room', id] as const;

export function useRoom(id: string | undefined) {
  return useQuery({
    queryKey: roomKey(id ?? ''),
    queryFn: () => getRoom(id!),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === 'waiting' ? 2000 : false),
  });
}
