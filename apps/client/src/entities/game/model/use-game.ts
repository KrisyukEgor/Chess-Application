import type { GameErrorDto, GameStateDto } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

import { createGameSocket } from '@/entities/game/api/socket';
import { gameKeys } from '@/entities/game/model/query-keys';
import { RttTracker } from '@/entities/game/model/rtt';

export function useGame(gameId: string | undefined) {
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const rttRef = useRef(new RttTracker());
  const connectedAtRef = useRef(0);
  const stateRef = useRef<GameStateDto | undefined>(undefined);
  const [state, setState] = useState<GameStateDto | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    setState(undefined);
    stateRef.current = undefined;
    setConnected(false);
    if (!gameId) return;

    setError(null);
    rttRef.current.reset();
    const socket = createGameSocket();
    socketRef.current = socket;

    const join = () => {
      connectedAtRef.current = Date.now();
      rttRef.current.reset();
      socket.emit(WS_EVENTS.GAME.JOIN, {
        gameId,
        ...(stateRef.current ? { lastPly: stateRef.current.lastPly } : {}),
      });
    };
    const onState = (next: GameStateDto) => {
      stateRef.current = next;
      setState(next);
      setConnected(true);
      setError(null);
      queryClient.setQueryData(gameKeys.detail(gameId), next);
    };
    const onError = (payload: GameErrorDto) => setError(payload.message);
    const onException = (payload: { message?: string }) =>
      setError(payload.message ?? 'Socket error');
    const onConnectError = (reason: Error) => setError(reason.message);
    const onDisconnect = () => {
      setConnected(false);
      rttRef.current.reset();
    };
    const onPong = (payload: { at: number }) => {
      if (payload.at < connectedAtRef.current) return;
      rttRef.current.update(payload.at);
    };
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
