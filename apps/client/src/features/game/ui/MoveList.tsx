import type { GameStateDto } from '@chess/shared';

import { formatMove, type Notation } from '@/entities/game';
import { ru } from '@/shared/i18n';

import styles from './MoveList.module.css';

interface MoveListProps {
  moves: GameStateDto['moves'];
  notation: Notation;
  onNotationChange: (notation: Notation) => void;
  russian: boolean;
}

export function MoveList({ moves, notation, onNotationChange, russian }: MoveListProps) {
  return (
    <div className={styles.movesBlock}>
      <div className="moves-head">
        <h2 className="field__label">{ru.game.moves}</h2>
        <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
          <button
            type="button"
            aria-pressed={notation === 'san'}
            onClick={() => onNotationChange('san')}
          >
            {ru.game.notationSan}
          </button>
          <button
            type="button"
            aria-pressed={notation === 'uci'}
            onClick={() => onNotationChange('uci')}
          >
            {ru.game.notationUci}
          </button>
        </div>
      </div>
      {moves.length === 0 ? (
        <p className="room-hint">{ru.game.noMoves}</p>
      ) : (
        <ol className={styles.moves}>
          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => (
            <li key={index}>
              <span className={styles.movesNum}>{index + 1}.</span>{' '}
              {moves[index * 2] ? formatMove(moves[index * 2], notation, russian) : ''}{' '}
              {moves[index * 2 + 1] ? formatMove(moves[index * 2 + 1], notation, russian) : ''}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
