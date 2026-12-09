import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { getRoomByCode, roomKey } from '@/entities/room';

export function useJoinRoom() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (code: string) => getRoomByCode(code),
    onSuccess: (room) => {
      queryClient.setQueryData(roomKey(room.id), room);
      void navigate(`/room/${room.id}`);
    },
  });
}
