import type { Color, GameStateDto, RoomDto, Square } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  formatClock,
  formatMove,
  isLegalMove,
  kingSquare,
  lastMoveColor,
  legalTargets,
  type Notation,
  pieceAt,
  type Premove,
  premoveTargets,
  type PromotionPiece,
  remainingMs,
} from '@/entities/game';
import { usePremove } from '@/features/game/model/use-premove';
import { getLocale, ru } from '@/shared/i18n';
import { playSound, unlockSound } from '@/shared/lib/sound';
import { Piece } from '@/shared/ui';

import { Board } from './Board';

type Promotion = { from: Square; to: Square; planned: boolean };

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

const PROMOTIONS: PromotionPiece[] = ['q', 'r', 'b', 'n'];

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
  const [selected, setSelected] = useState<Square | null>(null);
  const [flipped, setFlipped] = useState(myColor === 'b');
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [illegal, setIllegal] = useState<Square | null>(null);
  const [notation, setNotation] = useState<Notation>('san');
  const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | null>(null);
  const russian = getLocale() === 'ru';
  const [now, setNow] = useState(() => Date.now());
  const soundRef = useRef({
    gameId: state.id,
    moveCount: state.moves.length,
    check: state.isCheck,
  });
  const clockRef = useRef({
    serverTime: state.serverTime,
    localAt: Date.now(),
    rttMs: getRttMs(),
  });
  if (clockRef.current.serverTime !== state.serverTime) {
    clockRef.current = {
      serverTime: state.serverTime,
      localAt: Date.now(),
      rttMs: getRttMs(),
    };
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!illegal) return;
    const timer = window.setTimeout(() => setIllegal(null), 700);
    return () => window.clearTimeout(timer);
  }, [illegal]);

  useEffect(() => {
    setSelected(null);
    setPromotion(null);
    setIllegal(null);
  }, [state.fen]);

  useEffect(() => {
    setConfirmAction(null);
  }, [state.id]);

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

  const sendMove = useCallback(
    (from: Square, to: Square, piece?: PromotionPiece) => {
      send(WS_EVENTS.GAME.MOVE, {
        gameId: state.id,
        move: { from, to, ...(piece ? { promotion: piece } : {}) },
        messageId: crypto.randomUUID(),
        halfmove: state.moves.length + 1,
        fenBefore: state.fen,
        rttMs: getRttMs(),
      });
    },
    [state, send, getRttMs],
  );

  const sendPlanned = useCallback(
    (move: Premove) => sendMove(move.from, move.to, move.promotion),
    [sendMove],
  );
  const { planned, plan, clear, canPlan } = usePremove({
    state,
    myColor,
    connected,
    onReady: sendPlanned,
  });

  const canMove =
    state.status === 'in_progress' && myColor === state.turn && connected;
  const planning =
    state.status === 'in_progress' && myColor !== null && state.turn !== myColor;

  const targets = useMemo(() => {
    if (!selected) return [];
    if (canMove) return legalTargets(state.fen, selected);
    return myColor ? premoveTargets(state.fen, myColor, selected) : [];
  }, [state.fen, selected, canMove, myColor]);

  const handleSquare = (square: Square) => {
    if (myColor) unlockSound();
    if (!canMove && !planning) {
      setSelected(null);
      setPromotion(null);
      return;
    }
    if (selected && targets.includes(square)) {
      const piece = pieceAt(state.fen, selected);
      if (piece?.type === 'p' && (square[1] === '8' || square[1] === '1')) {
        setSelected(null);
        setPromotion({ from: selected, to: square, planned: !canMove });
        return;
      }
      setPromotion(null);
      if (canMove) sendMove(selected, square);
      else plan({ from: selected, to: square });
      setSelected(null);
      return;
    }
    if (selected) {
      const target = pieceAt(state.fen, square);
      if (target?.color !== myColor) {
        setIllegal(square);
        return;
      }
    }
    setPromotion(null);
    const piece = pieceAt(state.fen, square);
    setSelected(piece?.color === myColor ? square : null);
  };

  const handleDrop = (from: Square, to: Square) => {
    if (myColor) unlockSound();
    setPromotion(null);
    if (!canMove && !planning) return;
    const piece = pieceAt(state.fen, from);
    if (piece?.color !== myColor) return;
    setSelected(null);
    const legal = canMove ? isLegalMove(state.fen, from, to) : canPlan(from, to);
    if (!legal) {
      setIllegal(to);
      return;
    }
    if (piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
      setPromotion({ from, to, planned: !canMove });
      return;
    }
    if (canMove) sendMove(from, to);
    else plan({ from, to });
  };

  const act = (event: string) => send(event, { gameId: state.id });
  const checkSquare =
    state.isCheck && state.status === 'in_progress'
      ? kingSquare(state.fen, state.turn)
      : null;
  const lastMove = state.moves.at(-1);
  const isPlayer = myColor !== null;
  const canAct = connected && isPlayer && state.status === 'in_progress';
  const drawByMe = Boolean(state.drawOffer && state.drawOffer.by === myColor);
  const drawByThem = Boolean(
    state.drawOffer && isPlayer && state.drawOffer.by !== myColor,
  );
  const takebackByMe = Boolean(
    state.takebackRequest && state.takebackRequest.by === myColor,
  );
  const takebackByThem = Boolean(
    state.takebackRequest && isPlayer && state.takebackRequest.by !== myColor,
  );

  const result =
    state.status === 'finished'
      ? state.winner === 'draw'
        ? ru.game.draw
        : state.winner
          ? `${ru.game.winner}: ${state.winner === 'w' ? ru.room.white : ru.room.black}`
          : ru.game.result
      : state.isCheck
        ? ru.game.check
        : '';
  const status = !connected
    ? ru.game.connecting
    : state.status === 'finished'
      ? ru.game.statusFinished
      : state.status === 'waiting'
        ? ru.game.statusWaiting
        : myColor === null
          ? ru.game.statusSpectating
          : myColor === state.turn
            ? ru.game.statusYourTurn
            : ru.game.statusOpponentTurn;
  const clockMs = (color: Color) => remainingMs(state, color, now, clockRef.current);
  const heldNeedsAction = drawByThem || takebackByThem || Boolean(confirmAction);
  const heldTone = heldNeedsAction ? 'active' : state.status === 'finished' ? 'done' : 'idle';
  const effectiveStatusTone = state.status === 'finished' ? 'done' : 'idle';
  const topColor: Color = myColor === 'b' ? 'w' : 'b';
  const bottomColor: Color = topColor === 'w' ? 'b' : 'w';

  const renderClock = (color: Color) => {
    const time = clockMs(color);
    const active =
      state.turn === color &&
      state.status === 'in_progress' &&
      connected &&
      !heldNeedsAction;
    return (
      <div
        className={`clock clock--${color}${active ? ' clock--active' : ''}${
          time !== undefined && time < 30_000 ? ' clock--low' : ''
        }`}
      >
        <span className="clock__swatch" aria-hidden="true" />
        <span className="clock__name">
          {color === myColor ? ru.game.you : color === 'w' ? ru.room.white : ru.room.black}
          {time !== undefined && time < 30_000 && (
            <span className="clock__flag">{ru.game.lowTime}</span>
          )}
        </span>
        <span className="clock__time">{formatClock(time)}</span>
      </div>
    );
  };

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
      <div className="match-card match-card--live">
        <div className="match-board-column">
          <p className={`game-status game-status--${effectiveStatusTone}`} role="status">
            <span className="game-status__dot" aria-hidden="true" />
            {status}
            {state.isCheck && state.status === 'in_progress' && (
              <span className="game-status__check">{ru.game.check}</span>
            )}
          </p>

          <div className="board-clock board-clock--top">{renderClock(topColor)}</div>

          <div className="board-stage">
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
              interactive={canMove || planning}
              onSquareClick={handleSquare}
              onDrop={handleDrop}
            />
            {promotion && (
              <div className="promotion promotion--overlay" role="group" aria-label={ru.game.promotion}>
                <p className="field__label">{ru.game.promotion}</p>
                <div className="promotion__choices">
                  {PROMOTIONS.map((piece) => (
                    <button
                      key={piece}
                      className="promotion__piece"
                      type="button"
                      onClick={() => {
                        unlockSound();
                        if (promotion.planned) {
                          plan({ from: promotion.from, to: promotion.to, promotion: piece });
                        } else {
                          sendMove(promotion.from, promotion.to, piece);
                        }
                        setPromotion(null);
                      }}
                    >
                      <Piece type={piece} color={myColor ?? 'w'} />
                      <span className="promotion__name">{ru.game.pieces[piece]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="board-clock board-clock--bottom">{renderClock(bottomColor)}</div>

          <div className="board-tools">
            <button
              className="button button--ghost button--small"
              type="button"
              onClick={() => setFlipped((value) => !value)}
            >
              {ru.game.flip}
            </button>
          </div>
        </div>

        <div className="match-panel">
        <div className={`held-slot held-slot--${heldTone}`} aria-live="polite">
          {confirmAction ? (
            <div className="held-slot__body" role="alertdialog">
              <p>{confirmAction === 'resign' ? ru.game.resignConfirm : ru.game.drawConfirm}</p>
              <div className="actions">
                <button
                  className={confirmAction === 'resign' ? 'button button--danger' : 'button'}
                  type="button"
                  onClick={() => {
                    act(
                      confirmAction === 'resign'
                        ? WS_EVENTS.GAME.RESIGN
                        : WS_EVENTS.GAME.DRAW_OFFER,
                    );
                    setConfirmAction(null);
                  }}
                >
                  {ru.game.confirm}
                </button>
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() => setConfirmAction(null)}
                >
                  {ru.game.cancelAction}
                </button>
              </div>
            </div>
          ) : drawByThem ? (
            <div className="held-slot__body">
              <p>{ru.game.drawPendingTheirs}</p>
              <div className="actions">
                <button className="button" type="button" onClick={() => act(WS_EVENTS.GAME.DRAW_ACCEPT)}>
                  {ru.game.drawAccept}
                </button>
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() => act(WS_EVENTS.GAME.DRAW_DECLINE)}
                >
                  {ru.game.drawDecline}
                </button>
              </div>
            </div>
          ) : takebackByThem ? (
            <div className="held-slot__body">
              <p>{ru.game.takebackPendingTheirs}</p>
              <div className="actions">
                <button
                  className="button"
                  type="button"
                  onClick={() => act(WS_EVENTS.GAME.TAKEBACK_ACCEPT)}
                >
                  {ru.game.takebackAccept}
                </button>
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() => act(WS_EVENTS.GAME.TAKEBACK_DECLINE)}
                >
                  {ru.game.takebackDecline}
                </button>
              </div>
            </div>
          ) : drawByMe ? (
            <p className="held-slot__body">{ru.game.drawPendingMine}</p>
          ) : takebackByMe ? (
            <p className="held-slot__body">{ru.game.takebackPendingMine}</p>
          ) : planned ? (
            <div className="held-slot__body">
              <span>
                {ru.game.premovePlanned}: {planned.from} → {planned.to}
              </span>
              <button className="button button--ghost button--small" type="button" onClick={clear}>
                {ru.game.premoveCancel}
              </button>
            </div>
          ) : state.status === 'finished' ? (
            <div className="held-slot__body">
              <p className="held-slot__title">{result}</p>
              {state.reason && <p className="room-hint">{ru.game.reason[state.reason]}</p>}
              {heldActions}
            </div>
          ) : illegal ? (
            <p className="held-slot__body held-slot__body--error" role="status">
              {ru.game.illegalMove}
            </p>
          ) : (
            <p className="held-slot__empty">{ru.game.heldEmpty}</p>
          )}
        </div>

        <div className="moves-block">
          <div className="moves-head">
            <h3 className="field__label">{ru.game.moves}</h3>
            <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
              <button
                type="button"
                aria-pressed={notation === 'san'}
                onClick={() => setNotation('san')}
              >
                {ru.game.notationSan}
              </button>
              <button
                type="button"
                aria-pressed={notation === 'uci'}
                onClick={() => setNotation('uci')}
              >
                {ru.game.notationUci}
              </button>
            </div>
          </div>
          {state.moves.length === 0 ? (
            <p className="room-hint">{ru.game.noMoves}</p>
          ) : (
            <ol className="moves">
              {Array.from({ length: Math.ceil(state.moves.length / 2) }, (_, index) => (
                <li key={index}>
                  <span className="moves__num">{index + 1}.</span>{' '}
                  {state.moves[index * 2]
                    ? formatMove(state.moves[index * 2], notation, russian)
                    : ''}{' '}
                  {state.moves[index * 2 + 1]
                    ? formatMove(state.moves[index * 2 + 1], notation, russian)
                    : ''}
                </li>
              ))}
            </ol>
          )}
        </div>

        {canAct && (
          <div className="actions actions--game">
            <button
              className="button button--ghost"
              type="button"
              disabled={Boolean(state.drawOffer) || confirmAction !== null}
              onClick={() => setConfirmAction('draw')}
            >
              {ru.game.drawOffer}
            </button>
            <button
              className="button button--ghost"
              type="button"
              disabled={Boolean(state.takebackRequest)}
              onClick={() => act(WS_EVENTS.GAME.TAKEBACK_REQUEST)}
            >
              {ru.game.takeback}
            </button>
            <button
              className="button button--danger"
              type="button"
              disabled={confirmAction !== null}
              onClick={() => setConfirmAction('resign')}
            >
              {ru.game.resign}
            </button>
          </div>
        )}

      </div>
      </div>
    </>
  );
}
