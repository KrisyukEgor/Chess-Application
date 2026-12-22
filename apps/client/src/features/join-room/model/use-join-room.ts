import type { RoomDto } from '@chess/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { getRoomByCode, roomKey } from '@/entities/room';
import { ROUTES } from '@/shared/lib';

import type { JoinTarget } from './parse-room-input';

type JoinOutcome =
  | { kind: 'room'; id: string }
  | { kind: 'code'; room: RoomDto };

export function useJoinRoom() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (target: JoinTarget): Promise<JoinOutcome> => {
      if (target.kind === 'room') return { kind: 'room', id: target.id };
      const room = await getRoomByCode(target.code);
      return { kind: 'code', room };
    },
    onSuccess: (result) => {
      if (result.kind === 'room') {
        void navigate(ROUTES.roomDetail(result.id));
        return;
      }
      queryClient.setQueryData(roomKey(result.room.id), result.room);
      void navigate(ROUTES.roomDetail(result.room.id));
    },
  });
}
