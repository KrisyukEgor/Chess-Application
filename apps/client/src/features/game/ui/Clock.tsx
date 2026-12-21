import type { Color, GameStateDto, PieceType } from '@chess/shared';
import { useEffect, useRef, useState } from 'react';

import { formatClock, remainingMs } from '@/entities/game';
import { ru } from '@/shared/i18n';
import { Piece } from '@/shared/ui';

import styles from './Clock.module.css';

interface ClockProps {
  state: GameStateDto;
  color: Color;
  myColor: Color | null;
  connected: boolean;
  heldNeedsAction: boolean;
  getRttMs: () => number;
  captured?: PieceType[];
  advantage?: number;
}

export function Clock({
  state,
  color,
  myColor,
  connected,
  heldNeedsAction,
  getRttMs,
  captured = [],
  advantage = 0,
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
  const enemyColor: Color = color === 'w' ? 'b' : 'w';
  const groups = Array.from(
    captured.reduce((counts, type) => counts.set(type, (counts.get(type) ?? 0) + 1), new Map<PieceType, number>()),
  );

  const className = [styles.clock, active && styles.active, low && styles.low]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className}>
      <span
        className={`${styles.swatch} ${color === 'w' ? styles.swatchWhite : styles.swatchBlack}`}
        aria-hidden="true"
      />
      <span className={styles.identity}>
        <span className={styles.name}>{roleLabel ?? colorLabel}</span>
        {roleLabel && <span className={styles.colorLabel}>{colorLabel}</span>}
      </span>
      <span className={styles.right}>
        {(groups.length > 0 || advantage > 0) && (
          <span
            className={styles.captured}
            aria-label={advantage > 0 ? `${ru.game.materialAdvantage} +${advantage}` : ru.game.capturedPieces}
          >
            {groups.map(([type, count]) => (
              <span key={type} className={styles.capturedGroup}>
                <span className={styles.capturedPiece}>
                  <Piece type={type} color={enemyColor} mono />
                </span>
                {count > 1 && <span className={styles.capturedCount}>×{count}</span>}
              </span>
            ))}
            {advantage > 0 && <span className={styles.advantage}>+{advantage}</span>}
          </span>
        )}
        <span className={styles.time}>
          {low && <span className={styles.lowFlag}>{ru.game.lowTime}</span>}
          {formatClock(time)}
        </span>
      </span>
    </div>
  );
}
