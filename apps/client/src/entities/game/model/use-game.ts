import type { GameErrorDto, GameStateDto } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

import { createGameSocket } from '@/entities/game/api/socket';
import { RttTracker } from '@/entities/game/model/rtt';

export const gameKey = (id: string) => ['game', id] as const;

export function useGame(gameId: string | undefined) {
  const socketRef = useRef<Socket | null>(null);
  const rttRef = useRef(new RttTracker());
  const [state, setState] = useState<GameStateDto | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    setState(undefined);
    setConnected(false);
    if (!gameId) return;

    setError(null);
    rttRef.current.reset();
    const socket = createGameSocket();
    socketRef.current = socket;

    const join = () => {
      setConnected(true);
      setError(null);
      socket.emit(WS_EVENTS.GAME.JOIN, { gameId });
    };
    const onState = (next: GameStateDto) => setState(next);
    const onError = (payload: GameErrorDto) => setError(payload.message);
    const onException = (payload: { message?: string }) =>
      setError(payload.message ?? 'Socket error');
    const onConnectError = (reason: Error) => setError(reason.message);
    const onDisconnect = () => {
      setConnected(false);
      rttRef.current.reset();
    };
    const onPong = (payload: { at: number }) => rttRef.current.update(payload.at);
    const pingTimer = window.setInterval(() => {
      if (socket.connected) socket.emit(WS_EVENTS.GAME.PING, { at: Date.now() });
    }, 5_000);

    socket.on('connect', join);
    socket.on('connect_error', onConnectError);
    socket.on('disconnect', onDisconnect);
    socket.on(WS_EVENTS.GAME.STATE, onState);
    socket.on(WS_EVENTS.GAME.ERROR, onError);
    socket.on('exception', onException);
    socket.on(WS_EVENTS.GAME.PONG, onPong);
    if (socket.connected) join();

    return () => {
      socket.off('connect', join);
      socket.off('connect_error', onConnectError);
      socket.off('disconnect', onDisconnect);
      socket.off(WS_EVENTS.GAME.STATE, onState);
      socket.off(WS_EVENTS.GAME.ERROR, onError);
      socket.off('exception', onException);
      socket.off(WS_EVENTS.GAME.PONG, onPong);
      window.clearInterval(pingTimer);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [gameId]);

  const send = useCallback((event: string, payload: unknown) => {
    socketRef.current?.emit(event, payload);
  }, []);

  return {
    state,
    error,
    connected,
    send,
    getRttMs: () => rttRef.current.get(),
    clearError: () => setError(null),
  };
}
