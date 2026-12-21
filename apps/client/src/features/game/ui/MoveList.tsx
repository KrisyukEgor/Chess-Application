import type { GameStateDto } from '@chess/shared';

import { formatMove, type Notation } from '@/entities/game';
import { ru } from '@/shared/i18n';

import styles from './MoveList.module.css';

const MIN_ROWS = 14;

interface MoveListProps {
  moves: GameStateDto['moves'];
  notation: Notation;
  onNotationChange: (notation: Notation) => void;
  russian: boolean;
}

export function MoveList({ moves, notation, onNotationChange, russian }: MoveListProps) {
  const actualRows = Math.ceil(moves.length / 2);
  const rowCount = Math.max(MIN_ROWS, actualRows);
  const lastIndex = moves.length - 1;

  const cell = (index: number) => {
    const move = moves[index];
    if (!move) return null;
    return (
      <span className={[styles.cell, index === lastIndex ? styles.cellActive : ''].filter(Boolean).join(' ')}>
        {formatMove(move, notation, russian)}
      </span>
    );
  };

  return (
    <div className={styles.movesBlock}>
      <div className={styles.header}>
        <h2 className={styles.title}>{ru.game.moves}</h2>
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
        <p className={styles.movesEmpty} role="status">
          {ru.game.noMoves}
        </p>
      ) : (
        <ol className={styles.moves}>
          {Array.from({ length: rowCount }, (_, index) => {
            const whiteIndex = index * 2;
            const blackIndex = whiteIndex + 1;
            const empty = index >= actualRows;
            return (
              <li
                key={index}
                className={empty ? styles.rowEmpty : styles.row}
                aria-hidden={empty || undefined}
              >
                <span className={styles.rowNum}>{index + 1}.</span>
                {empty ? (
                  <>
                    <span className={styles.cell} />
                    <span className={styles.cell} />
                  </>
                ) : (
                  <>
                    <span className={styles.cellSlot}>{cell(whiteIndex)}</span>
                    <span className={styles.cellSlot}>{cell(blackIndex)}</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
