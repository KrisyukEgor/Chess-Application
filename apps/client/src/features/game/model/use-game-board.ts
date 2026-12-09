import type { Color, GameStateDto, Square } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  isLegalMove,
  legalTargets,
  pieceAt,
  type Premove,
  premoveTargets,
  type PromotionPiece,
} from '@/entities/game';
import { unlockSound } from '@/shared/lib/sound';

import { usePremove } from './use-premove';

export type Promotion = { from: Square; to: Square; planned: boolean };

interface UseGameBoardOptions {
  state: GameStateDto;
  myColor: Color | null;
  connected: boolean;
  send: (event: string, payload: unknown) => void;
  getRttMs: () => number;
}

export function useGameBoard({
  state,
  myColor,
  connected,
  send,
  getRttMs,
}: UseGameBoardOptions) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [illegal, setIllegal] = useState<Square | null>(null);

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

  const canMove = state.status === 'in_progress' && myColor === state.turn && connected;
  const planning = state.status === 'in_progress' && myColor !== null && state.turn !== myColor;

  const targets = useMemo(() => {
    if (!selected) return [];
    if (canMove) return legalTargets(state.fen, selected);
    return myColor ? premoveTargets(state.fen, myColor, selected) : [];
  }, [state.fen, selected, canMove, myColor]);

  const onSquareClick = (square: Square) => {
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

  const onDrop = (from: Square, to: Square) => {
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

  const onPromotion = (choice: Promotion, piece: PromotionPiece) => {
    unlockSound();
    if (choice.planned) {
      plan({ from: choice.from, to: choice.to, promotion: piece });
    } else {
      sendMove(choice.from, choice.to, piece);
    }
    setPromotion(null);
  };

  return {
    selected,
    illegal,
    promotion,
    planned,
    clear,
    targets,
    interactive: canMove || planning,
    onSquareClick,
    onDrop,
    onPromotion,
  };
}
