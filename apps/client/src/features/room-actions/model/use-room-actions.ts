import type { RoomDto, RoomRole } from '@chess/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  acceptRematch,
  cancelRoom,
  joinRoom,
  type JoinRoomResult,
  leaveRoom,
  requestRematch,
  roomKey,
} from '@/entities/room';

export function useRoomActions(id: string) {
  const queryClient = useQueryClient();

  const apply = (result: RoomDto | JoinRoomResult) => {
    const room = 'room' in result ? result.room : result;
    queryClient.setQueryData(roomKey(id), room);
  };

  return {
    join: useMutation({ mutationFn: (role: RoomRole) => joinRoom(id, role), onSuccess: apply }),
    leave: useMutation({ mutationFn: () => leaveRoom(id), onSuccess: apply }),
    cancel: useMutation({ mutationFn: () => cancelRoom(id), onSuccess: apply }),
    rematch: useMutation({ mutationFn: () => requestRematch(id), onSuccess: apply }),
    accept: useMutation({ mutationFn: () => acceptRematch(id), onSuccess: apply }),
  };
}
