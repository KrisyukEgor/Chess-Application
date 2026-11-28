import type { GameErrorDto, GameStateDto } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

import { createGameSocket } from '@/entities/game/api/socket';

export const gameKey = (id: string) => ['game', id] as const;

export function useGame(gameId: string | undefined) {
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!gameId) return;

    setError(null);
    const socket = createGameSocket();
    socketRef.current = socket;

    const join = () => {
      setConnected(true);
      socket.emit(WS_EVENTS.GAME.JOIN, { gameId });
    };
    const onState = (state: GameStateDto) =>
      queryClient.setQueryData(gameKey(gameId), state);
    const onError = (payload: GameErrorDto) => setError(payload.message);
    const onConnectError = (reason: Error) => setError(reason.message);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', join);
    socket.on('connect_error', onConnectError);
    socket.on('disconnect', onDisconnect);
    socket.on(WS_EVENTS.GAME.STATE, onState);
    socket.on(WS_EVENTS.GAME.ERROR, onError);
    if (socket.connected) join();

    return () => {
      socket.off('connect', join);
      socket.off('connect_error', onConnectError);
      socket.off('disconnect', onDisconnect);
      socket.off(WS_EVENTS.GAME.STATE, onState);
      socket.off(WS_EVENTS.GAME.ERROR, onError);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [gameId, queryClient]);

  const send = useCallback((event: string, payload: unknown) => {
    socketRef.current?.emit(event, payload);
  }, []);

  const { data: state } = useQuery<GameStateDto>({
    queryKey: gameKey(gameId ?? ''),
    enabled: false,
  });

  return { state, error, connected, send, clearError: () => setError(null) };
}
