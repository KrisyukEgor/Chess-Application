import type { Color, GameStateDto } from '@chess/shared';
import { useEffect, useRef, useState } from 'react';

import { formatClock, remainingMs } from '@/entities/game';
import { ru } from '@/shared/i18n';

import styles from './Clock.module.css';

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
  const colorLabel = color === 'w' ? ru.room.white : ru.room.black;
  const roleLabel = color === myColor ? ru.game.you : myColor ? ru.game.opponent : null;

  const className = [
    styles.clock,
    active && styles.active,
    low && styles.low,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className}>
      <span className={`${styles.swatch} ${color === 'w' ? styles.swatchWhite : styles.swatchBlack}`} aria-hidden="true" />
      <span className={styles.identity}>
        <span className={styles.name}>{roleLabel ?? colorLabel}</span>
        {roleLabel && <span className={styles.colorLabel}>{colorLabel}</span>}
      </span>
      <span className={styles.time}>
        {low && <span className={styles.lowFlag}>{ru.game.lowTime}</span>}
        {formatClock(time)}
      </span>
    </div>
  );
}
