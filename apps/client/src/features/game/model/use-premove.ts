import type { Color, GameStateDto, Square } from '@chess/shared';
import { useEffect, useRef, useState } from 'react';

import {
  decidePremove,
  isPremovePlayable,
  type Premove,
} from '@/entities/game/model/premove';

interface UsePremoveOptions {
  state: GameStateDto;
  myColor: Color | null;
  connected: boolean;
  onReady: (move: Premove) => void;
}

export function usePremove({ state, myColor, connected, onReady }: UsePremoveOptions) {
  const pendingRef = useRef<Premove | null>(null);
  const [planned, setPlanned] = useState<Premove | null>(null);
  const gameIdRef = useRef(state.id);

  const setPending = (next: Premove | null) => {
    pendingRef.current = next;
    setPlanned(next);
  };

  useEffect(() => {
    if (gameIdRef.current !== state.id) {
      gameIdRef.current = state.id;
      setPending(null);
    }
  }, [state.id]);

  useEffect(() => {
    const decision = decidePremove(
      pendingRef.current,
      state,
      myColor,
      connected,
      gameIdRef.current,
    );
    if (decision.pending !== pendingRef.current || decision.send) {
      setPending(decision.pending);
    }
    if (decision.send) onReady(decision.send);
  }, [state, myColor, connected, onReady]);

  return {
    planned,
    plan: (move: Premove) => setPending(move),
    clear: () => setPending(null),
    canPlan: (from: Square, to: Square) =>
      myColor !== null && isPremovePlayable(state.fen, myColor, { from, to }),
  };
}
