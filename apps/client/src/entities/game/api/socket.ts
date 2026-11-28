import { io, type Socket } from 'socket.io-client';

import { getAccessToken } from '@/shared/api';

export function createGameSocket(): Socket {
  return io('/game', {
    auth: { token: getAccessToken() },
    transports: ['websocket', 'polling'],
  });
}
