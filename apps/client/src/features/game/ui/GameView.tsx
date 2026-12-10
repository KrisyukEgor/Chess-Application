import type { Color, GameStateDto, RoomDto } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { type ReactNode, useEffect, useState } from 'react';

import type { Notation } from '@/entities/game';
import { useGameBoard } from '@/features/game/model/use-game-board';
import { useGameSounds } from '@/features/game/model/use-game-sounds';
import { getLocale, ru } from '@/shared/i18n';

import { GameBoardArea } from './GameBoardArea';
import { GameControls } from './GameControls';
import styles from './GameView.module.css';
import { HeldPanel } from './HeldPanel';
import { MoveList } from './MoveList';

interface GameViewProps {
  state: GameStateDto;
  room: RoomDto;
  userId?: string;
  connected: boolean;
  error: string | null;
  clearError: () => void;
  send: (event: string, payload: unknown) => void;
  getRttMs: () => number;
  heldActions?: ReactNode;
}

export function GameView({
  state,
  room,
  userId,
  connected,
  error,
  clearError,
  send,
  getRttMs,
  heldActions,
}: GameViewProps) {
  const myColor: Color | null =
    userId === room.whitePlayerId ? 'w' : userId === room.blackPlayerId ? 'b' : null;
  const [flipped, setFlipped] = useState(myColor === 'b');
  const [notation, setNotation] = useState<Notation>('san');
  const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | 'abort' | null>(null);
  const russian = getLocale() === 'ru';

  useGameSounds({ state, myColor });

  useEffect(() => {
    setConfirmAction(null);
  }, [state.id]);

  const board = useGameBoard({ state, myColor, connected, send, getRttMs });

  const act = (event: string) => send(event, { gameId: state.id });
  const isPlayer = myColor !== null;
  const canAct = connected && isPlayer && state.status === 'in_progress';
  const drawByMe = Boolean(state.drawOffer && state.drawOffer.by === myColor);
  const drawByThem = Boolean(state.drawOffer && isPlayer && state.drawOffer.by !== myColor);
  const takebackByMe = Boolean(state.takebackRequest && state.takebackRequest.by === myColor);
  const takebackByThem = Boolean(
    state.takebackRequest && isPlayer && state.takebackRequest.by !== myColor,
  );
  const heldNeedsAction = drawByThem || takebackByThem || Boolean(confirmAction);

  return (
    <>
      {error && (
        <p className="alert alert--error" role="alert">
          {error}{' '}
          <button
            className="alert__close"
            type="button"
            aria-label={ru.common.dismiss}
            onClick={clearError}
          >
            ×
          </button>
        </p>
      )}
      <div className={`match-card ${styles.matchCardLive}`}>
        <GameBoardArea
          state={state}
          myColor={myColor}
          connected={connected}
          getRttMs={getRttMs}
          heldNeedsAction={heldNeedsAction}
          flipped={flipped}
          onToggleFlip={() => setFlipped((value) => !value)}
          selected={board.selected}
          targets={board.targets}
          illegal={board.illegal}
          planned={board.planned}
          interactive={board.interactive}
          onSquareClick={board.onSquareClick}
          onDrop={board.onDrop}
          promotion={board.promotion}
          onPromotion={board.onPromotion}
        />

        <div className="match-panel">
          <HeldPanel
            state={state}
            drawByMe={drawByMe}
            drawByThem={drawByThem}
            takebackByMe={takebackByMe}
            takebackByThem={takebackByThem}
            confirmAction={confirmAction}
            onAct={act}
            onCancelConfirm={() => setConfirmAction(null)}
            planned={board.planned}
            onClearPremove={board.clear}
            illegal={board.illegal}
            heldActions={heldActions}
            heldNeedsAction={heldNeedsAction}
          />
          <MoveList
            moves={state.moves}
            notation={notation}
            onNotationChange={setNotation}
            russian={russian}
          />
          <GameControls
            state={state}
            canAct={canAct}
            confirming={confirmAction !== null}
            onDraw={() => setConfirmAction('draw')}
            onTakeback={() => act(WS_EVENTS.GAME.TAKEBACK_REQUEST)}
            onResign={() => setConfirmAction('resign')}
            onAbort={() => setConfirmAction('abort')}
          />
        </div>
      </div>
    </>
  );
}
