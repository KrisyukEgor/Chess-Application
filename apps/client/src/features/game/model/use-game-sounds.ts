import type { Color, GameStateDto } from '@chess/shared';
import { useEffect, useRef } from 'react';

import { lastMoveColor } from '@/entities/game';
import { playSound } from '@/shared/lib/sound';

interface UseGameSoundsOptions {
  state: GameStateDto;
  myColor: Color | null;
}

export function useGameSounds({ state, myColor }: UseGameSoundsOptions) {
  const soundRef = useRef({
    gameId: state.id,
    moveCount: state.moves.length,
    check: state.isCheck,
  });

  useEffect(() => {
    const previous = soundRef.current;
    if (previous.gameId !== state.id) {
      soundRef.current = { gameId: state.id, moveCount: state.moves.length, check: state.isCheck };
      return;
    }
    if (
      myColor &&
      state.moves.length > previous.moveCount &&
      lastMoveColor(state.moves) === myColor
    ) {
      playSound('move');
    }
    if (state.isCheck && !previous.check) playSound('check');
    soundRef.current = { gameId: state.id, moveCount: state.moves.length, check: state.isCheck };
  }, [state, myColor]);
}
