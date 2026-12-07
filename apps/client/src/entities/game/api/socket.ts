import { WS_EVENTS } from '@chess/shared';
import { io, type Socket } from 'socket.io-client';

import { getAccessToken } from '@/shared/api';
import { MOCK_GAME_STATE } from '@/shared/api/mock';

function createMockSocket(): Socket {
  const handlers = new Map<string, Set<(...args: unknown[]) => void>>();
  const emitLocal = (event: string, ...args: unknown[]) => {
    handlers.get(event)?.forEach((fn) => fn(...args));
  };
  const mock = {
    connected: true,
    on(event: string, fn: (...args: unknown[]) => void) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(fn);
      if (event === 'connect') queueMicrotask(() => fn());
      return mock;
    },
    off(event: string, fn: (...args: unknown[]) => void) {
      handlers.get(event)?.delete(fn);
      return mock;
    },
    emit(event: string) {
      if (event === WS_EVENTS.GAME.JOIN) {
        queueMicrotask(() =>
          emitLocal(WS_EVENTS.GAME.STATE, { ...MOCK_GAME_STATE, serverTime: new Date().toISOString() }),
        );
      }
      return mock;
    },
    disconnect() {
      mock.connected = false;
      return mock;
    },
  };
  return mock as unknown as Socket;
}

export function createGameSocket(): Socket {
  if (import.meta.env.VITE_MOCK === 'true') {
    return createMockSocket();
  }
  return io('/game', {
    auth: (callback) => callback({ token: getAccessToken() }),
    transports: ['websocket', 'polling'],
  });
}
