import type { Color, GameStateDto } from '@chess/shared';
import { useEffect, useRef, useState } from 'react';

import { formatClock, remainingMs } from '@/entities/game';
import { ru } from '@/shared/i18n';

interface ClockProps {
  state: GameStateDto;
  color: Color;
  myColor: Color | null;
  connected: boolean;
  heldNeedsAction: boolean;
  getRttMs: () => number;
}

export function Clock({
  state,
  color,
  myColor,
  connected,
  heldNeedsAction,
  getRttMs,
}: ClockProps) {
  const [now, setNow] = useState(() => Date.now());
  const anchor = useRef({
    serverTime: state.serverTime,
    localAt: Date.now(),
    rttMs: getRttMs(),
  });
  if (anchor.current.serverTime !== state.serverTime) {
    anchor.current = {
      serverTime: state.serverTime,
      localAt: Date.now(),
      rttMs: getRttMs(),
    };
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, []);

  const time = remainingMs(state, color, now, anchor.current);
  const low = time !== undefined && time < 30_000;
  const active =
    state.turn === color && state.status === 'in_progress' && connected && !heldNeedsAction;

  return (
    <div
      className={`clock clock--${color}${active ? ' clock--active' : ''}${low ? ' clock--low' : ''}`}
    >
      <span className="clock__swatch" aria-hidden="true" />
      <span className="clock__name">
        {color === myColor ? ru.game.you : color === 'w' ? ru.room.white : ru.room.black}
        {low && <span className="clock__flag">{ru.game.lowTime}</span>}
      </span>
      <span className="clock__time">{formatClock(time)}</span>
    </div>
  );
}
