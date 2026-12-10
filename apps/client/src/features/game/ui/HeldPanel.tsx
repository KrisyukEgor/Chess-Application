import type { GameStateDto, Square } from '@chess/shared';
import { WS_EVENTS } from '@chess/shared';
import { type ReactNode } from 'react';

import type { Premove } from '@/entities/game';
import { ru } from '@/shared/i18n';

import styles from './HeldPanel.module.css';

type ConfirmAction = 'resign' | 'draw' | null;

const HELD_TONE_CLASS = {
  active: styles.heldSlotActive,
  done: styles.heldSlotDone,
  idle: '',
} as const;

interface HeldPanelProps {
  state: GameStateDto;
  drawByMe: boolean;
  drawByThem: boolean;
  takebackByMe: boolean;
  takebackByThem: boolean;
  confirmAction: ConfirmAction;
  onAct: (event: string) => void;
  onCancelConfirm: () => void;
  planned: Premove | null;
  onClearPremove: () => void;
  illegal: Square | null;
  heldActions?: ReactNode;
  heldNeedsAction: boolean;
}

export function HeldPanel({
  state,
  drawByMe,
  drawByThem,
  takebackByMe,
  takebackByThem,
  confirmAction,
  onAct,
  onCancelConfirm,
  planned,
  onClearPremove,
  illegal,
  heldActions,
  heldNeedsAction,
}: HeldPanelProps) {
  const heldTone = heldNeedsAction ? 'active' : state.status === 'finished' ? 'done' : 'idle';

  const resultText = () => {
    if (state.status !== 'finished') return state.isCheck ? ru.game.check : '';
    if (state.winner === 'draw') return ru.game.draw;
    if (state.winner) {
      return `${ru.game.winner}: ${state.winner === 'w' ? ru.room.white : ru.room.black}`;
    }
    return ru.game.result;
  };

  const body = () => {
    if (confirmAction) {
      return (
        <div className={styles.heldSlotBody} role="alertdialog">
          <p>{confirmAction === 'resign' ? ru.game.resignConfirm : ru.game.drawConfirm}</p>
          <div className="actions">
            <button
              className={confirmAction === 'resign' ? 'button button--danger' : 'button'}
              type="button"
              onClick={() => {
                onAct(
                  confirmAction === 'resign'
                    ? WS_EVENTS.GAME.RESIGN
                    : WS_EVENTS.GAME.DRAW_OFFER,
                );
                onCancelConfirm();
              }}
            >
              {ru.game.confirm}
            </button>
            <button className="button button--ghost" type="button" onClick={onCancelConfirm}>
              {ru.game.cancelAction}
            </button>
          </div>
        </div>
      );
    }
    if (drawByThem) {
      return (
        <div className={styles.heldSlotBody}>
          <p>{ru.game.drawPendingTheirs}</p>
          <div className="actions">
            <button className="button" type="button" onClick={() => onAct(WS_EVENTS.GAME.DRAW_ACCEPT)}>
              {ru.game.drawAccept}
            </button>
            <button
              className="button button--ghost"
              type="button"
              onClick={() => onAct(WS_EVENTS.GAME.DRAW_DECLINE)}
            >
              {ru.game.drawDecline}
            </button>
          </div>
        </div>
      );
    }
    if (takebackByThem) {
      return (
        <div className={styles.heldSlotBody}>
          <p>{ru.game.takebackPendingTheirs}</p>
          <div className="actions">
            <button
              className="button"
              type="button"
              onClick={() => onAct(WS_EVENTS.GAME.TAKEBACK_ACCEPT)}
            >
              {ru.game.takebackAccept}
            </button>
            <button
              className="button button--ghost"
              type="button"
              onClick={() => onAct(WS_EVENTS.GAME.TAKEBACK_DECLINE)}
            >
              {ru.game.takebackDecline}
            </button>
          </div>
        </div>
      );
    }
    if (drawByMe) return <p className={styles.heldSlotBody}>{ru.game.drawPendingMine}</p>;
    if (takebackByMe) return <p className={styles.heldSlotBody}>{ru.game.takebackPendingMine}</p>;
    if (planned) {
      return (
        <div className={styles.heldSlotBody}>
          <span>
            {ru.game.premovePlanned}: {planned.from} → {planned.to}
          </span>
          <button className="button button--ghost button--small" type="button" onClick={onClearPremove}>
            {ru.game.premoveCancel}
          </button>
        </div>
      );
    }
    if (state.status === 'finished') {
      return (
        <div className={styles.heldSlotBody}>
          <p className={styles.heldSlotTitle}>{resultText()}</p>
          {state.reason && <p className="room-hint">{ru.game.reason[state.reason]}</p>}
          {heldActions}
        </div>
      );
    }
    if (illegal) {
      return (
        <p className={`${styles.heldSlotBody} ${styles.heldSlotBodyError}`} role="status">
          {ru.game.illegalMove}
        </p>
      );
    }
    return <p className={styles.heldSlotEmpty}>{ru.game.heldEmpty}</p>;
  };

  return (
    <div className={`${styles.heldSlot} ${HELD_TONE_CLASS[heldTone]}`} aria-live="polite">
      {body()}
    </div>
  );
}
