import type { GameStateDto } from '@chess/shared';

import { ru } from '@/shared/i18n';

import styles from './GameControls.module.css';

interface GameControlsProps {
  state: GameStateDto;
  canAct: boolean;
  confirming: boolean;
  onDraw: () => void;
  onTakeback: () => void;
  onResign: () => void;
  onAbort: () => void;
}

export function GameControls({
  state,
  canAct,
  confirming,
  onDraw,
  onTakeback,
  onResign,
  onAbort,
}: GameControlsProps) {
  if (!canAct) return null;

  return (
    <div className={styles.controls}>
      <div className={styles.secondary}>
        {state.moves.length < 2 && (
          <button
            className="button button--ghost"
            type="button"
            disabled={confirming}
            onClick={onAbort}
          >
            {ru.game.abort}
          </button>
        )}
        <button
          className="button button--ghost"
          type="button"
          disabled={Boolean(state.drawOffer) || confirming}
          onClick={onDraw}
        >
          {ru.game.drawOffer}
        </button>
        <button
          className="button button--ghost"
          type="button"
          disabled={Boolean(state.takebackRequest)}
          onClick={onTakeback}
        >
          {ru.game.takeback}
        </button>
      </div>
      <button
        className={`button ${styles.resign}`}
        type="button"
        disabled={confirming}
        onClick={onResign}
      >
        {ru.game.resign}
      </button>
    </div>
  );
}
