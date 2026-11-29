import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { createRoom, roomKey } from '@/entities/room';

export function useCreateRoom() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: createRoom,
    onSuccess: (room) => {
      queryClient.setQueryData(roomKey(room.id), room);
      void navigate(`/room/${room.id}`);
    },
  });
}
