import type { Color, GameStateDto, RoomDto, Square } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { useEffect, useMemo, useState } from 'react';

import {
  formatClock,
  isLegalMove,
  kingSquare,
  legalTargets,
  PIECE_GLYPH,
  pieceAt,
  remainingMs,
} from '@/features/game/model/board';
import { ru } from '@/shared/i18n';

import { Board } from './Board';

type PromotionPiece = 'q' | 'r' | 'b' | 'n';
type Promotion = { from: Square; to: Square };

interface GameViewProps {
  state: GameStateDto;
  room: RoomDto;
  userId?: string;
  connected: boolean;
  error: string | null;
  clearError: () => void;
  send: (event: string, payload: unknown) => void;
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
}: GameViewProps) {
  const myColor: Color | null =
    userId === room.whitePlayerId ? 'w' : userId === room.blackPlayerId ? 'b' : null;
  const [selected, setSelected] = useState<Square | null>(null);
  const [flipped, setFlipped] = useState(myColor === 'b');
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [illegal, setIllegal] = useState<Square | null>(null);
  const [now, setNow] = useState(() => Date.now());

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

  const targets = useMemo(
    () => (selected ? legalTargets(state.fen, selected) : []),
    [state.fen, selected],
  );
  const canMove = state.status === 'in_progress' && myColor === state.turn && connected;

  const sendMove = (from: Square, to: Square, piece?: PromotionPiece) => {
    send(WS_EVENTS.GAME.MOVE, {
      gameId: state.id,
      move: { from, to, ...(piece ? { promotion: piece } : {}) },
      messageId: crypto.randomUUID(),
      halfmove: state.moves.length + 1,
      fenBefore: state.fen,
    });
  };

  const handleSquare = (square: Square) => {
    if (!canMove) {
      setSelected(null);
      return;
    }
    if (selected && targets.includes(square)) {
      const piece = pieceAt(state.fen, selected);
      if (piece?.type === 'p' && (square[1] === '8' || square[1] === '1')) {
        setPromotion({ from: selected, to: square });
      } else {
        sendMove(selected, square);
        setSelected(null);
      }
      return;
    }
    if (selected) {
      const target = pieceAt(state.fen, square);
      if (target?.color !== myColor) {
        setIllegal(square);
        return;
      }
    }
    const piece = pieceAt(state.fen, square);
    setSelected(piece?.color === myColor ? square : null);
  };

  const handleDrop = (from: Square, to: Square) => {
    if (!canMove) return;
    const piece = pieceAt(state.fen, from);
    if (piece?.color !== myColor) return;
    setSelected(null);
    if (!isLegalMove(state.fen, from, to)) {
      setIllegal(to);
      return;
    }
    if (piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
      setPromotion({ from, to });
      return;
    }
    sendMove(from, to);
  };

  const act = (event: string) => send(event, { gameId: state.id });
  const checkSquare =
    state.isCheck && state.status === 'in_progress'
      ? kingSquare(state.fen, state.turn)
      : null;
  const lastMove = state.moves.at(-1);
  const canAct = connected && state.status === 'in_progress';
  const drawByMe = Boolean(state.drawOffer && state.drawOffer.by === myColor);
  const drawByThem = Boolean(state.drawOffer && !drawByMe);
  const takebackByMe = Boolean(
    state.takebackRequest && state.takebackRequest.by === myColor,
  );
  const takebackByThem = Boolean(state.takebackRequest && !takebackByMe);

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

  return (
    <div className="match-card match-card--live">
      <div className="match-board-column">
        <div className="clocks">
          {(['w', 'b'] as const).map((color) => (
            <div
              key={color}
              className={`clock clock--${color}${
                state.turn === color && state.status === 'in_progress'
                  ? ' clock--active'
                  : ''
              }`}
            >
              <span className="clock__swatch" />
              <span className="clock__name">
                {color === myColor
                  ? ru.game.you
                  : color === 'w'
                    ? ru.room.white
                    : ru.room.black}
              </span>
              <span className="clock__time">
                {formatClock(remainingMs(state, color, now))}
              </span>
            </div>
          ))}
        </div>

        <Board
          fen={state.fen}
          myColor={myColor}
          flipped={flipped}
          selected={selected}
          targets={targets}
          illegalSquare={illegal}
          lastMove={lastMove}
          checkSquare={checkSquare}
          onSquareClick={handleSquare}
          onDrop={handleDrop}
        />
        {!connected && <p className="room-hint">{ru.game.connecting}</p>}
      </div>

      <div className="match-panel">
        <div className="match-panel__head">
          <h2 className="panel__title">{ru.room.title}</h2>
          <span className="match-code">{room.code}</span>
        </div>

        {illegal && (
          <p className="notice notice--illegal" role="status">
            {ru.game.illegalMove}
          </p>
        )}
        {result && <p className="notice notice--result">{result}</p>}
        {state.reason && state.status === 'finished' && (
          <p className="room-hint">{ru.game.reason[state.reason]}</p>
        )}

        {drawByMe && <p className="notice notice--held">{ru.game.drawPendingMine}</p>}
        {drawByThem && (
          <div className="notice notice--held">
            <p>{ru.game.drawPendingTheirs}</p>
            <div className="actions">
              <button
                className="button"
                type="button"
                onClick={() => act(WS_EVENTS.GAME.DRAW_ACCEPT)}
              >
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
        )}
        {takebackByMe && (
          <p className="notice notice--held">{ru.game.takebackPendingMine}</p>
        )}
        {takebackByThem && (
          <div className="notice notice--held">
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
        )}

        {promotion && (
          <div className="promotion">
            <p className="field__label">{ru.game.promotion}</p>
            <div className="promotion__choices">
              {PROMOTIONS.map((piece) => (
                <button
                  key={piece}
                  className="promotion__piece"
                  type="button"
                  onClick={() => {
                    sendMove(promotion.from, promotion.to, piece);
                    setPromotion(null);
                  }}
                >
                  <span>{PIECE_GLYPH[myColor ?? 'w'][piece]}</span>
                  <span className="promotion__name">{ru.game.pieces[piece]}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="moves-block">
          <h3 className="field__label">{ru.game.moves}</h3>
          {state.moves.length === 0 ? (
            <p className="room-hint">{ru.game.noMoves}</p>
          ) : (
            <ol className="moves">
              {Array.from({ length: Math.ceil(state.moves.length / 2) }, (_, index) => (
                <li key={index}>
                  <span className="moves__num">{index + 1}.</span>{' '}
                  {state.moves[index * 2]?.san ?? ''} {state.moves[index * 2 + 1]?.san ?? ''}
                </li>
              ))}
            </ol>
          )}
        </div>

        {canAct && (
          <div className="actions">
            <button
              className="button button--ghost"
              type="button"
              disabled={Boolean(state.drawOffer)}
              onClick={() => act(WS_EVENTS.GAME.DRAW_OFFER)}
            >
              {ru.game.drawOffer}
            </button>
            {!room.rated && (
              <button
                className="button button--ghost"
                type="button"
                disabled={Boolean(state.takebackRequest)}
                onClick={() => act(WS_EVENTS.GAME.TAKEBACK_REQUEST)}
              >
                {ru.game.takeback}
              </button>
            )}
            <button
              className="button button--danger"
              type="button"
              onClick={() => act(WS_EVENTS.GAME.RESIGN)}
            >
              {ru.game.resign}
            </button>
          </div>
        )}

        <button
          className="button button--ghost button--small"
          type="button"
          onClick={() => setFlipped((value) => !value)}
        >
          {ru.game.flip}
        </button>

        {error && (
          <p className="alert alert--error" role="alert">
            {error}{' '}
            <button className="alert__close" type="button" onClick={clearError}>
              ×
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
