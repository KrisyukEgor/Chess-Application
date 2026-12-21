import type { Color, GameStateDto, Square } from '@chess/shared';

import {
  capturedPieces,
  kingSquare,
  materialBalance,
  type Premove,
  type PromotionPiece,
} from '@/entities/game';
import type { Promotion } from '@/features/game/model/use-game-board';
import { ru } from '@/shared/i18n';
import { Piece } from '@/shared/ui';

import { Board } from './Board';
import { Clock } from './Clock';
import styles from './GameBoardArea.module.css';

const PROMOTIONS: PromotionPiece[] = ['q', 'r', 'b', 'n'];

interface GameBoardAreaProps {
  state: GameStateDto;
  myColor: Color | null;
  connected: boolean;
  getRttMs: () => number;
  heldNeedsAction: boolean;
  flipped: boolean;
  onToggleFlip: () => void;
  selected: Square | null;
  targets: Square[];
  illegal: Square | null;
  planned: Premove | null;
  interactive: boolean;
  onSquareClick: (square: Square) => void;
  onDrop: (from: Square, to: Square) => void;
  promotion: Promotion | null;
  onPromotion: (promotion: Promotion, piece: PromotionPiece) => void;
}

export function GameBoardArea({
  state,
  myColor,
  connected,
  getRttMs,
  heldNeedsAction,
  flipped,
  onToggleFlip,
  selected,
  targets,
  illegal,
  planned,
  interactive,
  onSquareClick,
  onDrop,
  promotion,
  onPromotion,
}: GameBoardAreaProps) {
  const topColor: Color = myColor === 'b' ? 'w' : 'b';
  const bottomColor: Color = topColor === 'w' ? 'b' : 'w';
  const inProgress = state.status === 'in_progress';
  const checking = state.isCheck && inProgress;
  const activeTurn = inProgress && connected && myColor === state.turn && !heldNeedsAction;

  const statusText = () => {
    if (!connected) return ru.game.connecting;
    if (state.status === 'finished') return ru.game.statusFinished;
    if (state.status === 'waiting') return ru.game.statusWaiting;
    if (myColor === null) return ru.game.statusSpectating;
    if (myColor === state.turn) return ru.game.statusYourTurn;
    return ru.game.statusOpponentTurn;
  };

  const checkSquare = checking ? kingSquare(state.fen, state.turn) : null;
  const lastMove = state.moves.at(-1);
  const captured = capturedPieces(state.moves);
  const balance = materialBalance(state.fen);
  const advantageFor = (color: Color) => Math.max(0, balance * (color === 'w' ? 1 : -1));

  const statusClass = [
    styles.gameStatus,
    checking ? styles.gameStatusCheckTone : activeTurn ? styles.gameStatusActive : '',
    state.status === 'finished' ? styles.gameStatusDone : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.boardColumn}>
      <div className={styles.boardHeader}>
        <p className={statusClass} role="status">
          <span className={styles.gameStatusDot} aria-hidden="true" />
          {statusText()}
          {checking && <span className={styles.gameStatusCheck}>{ru.game.check}</span>}
        </p>
        <button
          className="button button--ghost button--small"
          type="button"
          onClick={onToggleFlip}
        >
          {ru.game.flip}
        </button>
      </div>

      <Clock
        state={state}
        color={topColor}
        myColor={myColor}
        connected={connected}
        heldNeedsAction={heldNeedsAction}
        getRttMs={getRttMs}
        captured={captured[topColor]}
        advantage={advantageFor(topColor)}
      />

      <div className={styles.boardStage}>
        <Board
          fen={state.fen}
          myColor={myColor}
          flipped={flipped}
          selected={selected}
          targets={targets}
          illegalSquare={illegal}
          lastMove={lastMove}
          checkSquare={checkSquare}
          premoveFrom={planned?.from ?? null}
          premoveTo={planned?.to ?? null}
          interactive={interactive}
          onSquareClick={onSquareClick}
          onDrop={onDrop}
        />
        {promotion && (
          <div
            className={`${styles.promotion} ${styles.promotionOverlay}`}
            role="group"
            aria-label={ru.game.promotion}
          >
            <p className={styles.promotionLabel}>{ru.game.promotion}</p>
            <div className={styles.promotionChoices}>
              {PROMOTIONS.map((piece) => (
                <button
                  key={piece}
                  className={styles.promotionPiece}
                  type="button"
                  onClick={() => onPromotion(promotion, piece)}
                >
                  <Piece type={piece} color={myColor ?? 'w'} />
                  <span className={styles.promotionName}>{ru.game.pieces[piece]}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <Clock
        state={state}
        color={bottomColor}
        myColor={myColor}
        connected={connected}
        heldNeedsAction={heldNeedsAction}
        getRttMs={getRttMs}
        captured={captured[bottomColor]}
        advantage={advantageFor(bottomColor)}
      />
    </div>
  );
}
