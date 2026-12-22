import { useEffect, useRef } from 'react';

import { adminActionHint, adminConfirmTitle } from '@/features/admin/model/labels';
import type { Pending } from '@/features/admin/model/types';
import styles from '@/features/admin/ui/AdminPanel.module.css';
import { ru } from '@/shared/i18n';

export function ConfirmBanner({
  confirm,
  reason,
  setReason,
  needsReason,
  pending,
  error,
  onRun,
  onCancel,
}: {
  confirm: Pending;
  reason: string;
  setReason: (value: string) => void;
  needsReason: boolean;
  pending: boolean;
  error: boolean;
  onRun: () => void;
  onCancel: () => void;
}) {
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const title = adminConfirmTitle(confirm.action, confirm.username);

  useEffect(() => {
    const target = needsReason ? reasonRef.current : confirmRef.current;
    target?.focus();
  }, [confirm.id, confirm.action, needsReason]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const variant =
    confirm.action === 'block'
      ? styles.confirmBlock
      : confirm.action === 'unblock'
        ? styles.confirmUnblock
        : styles.confirmLogout;
  const confirmButton = `button button--small${confirm.action === 'block' ? ' button--danger' : ''}`;

  return (
    <div className={`${styles.confirmBanner} ${variant}`} role="group" aria-label={title}>
      <div className={styles.confirmHead}>
        <p className={styles.confirmTitle}>{title}</p>
        <p className={styles.confirmHint}>{adminActionHint(confirm.action)}</p>
      </div>
      {needsReason && (
        <div className={styles.confirmReason}>
          <label className="field">
            <span className="field__label">{ru.admin.reason}</span>
            <textarea
              ref={reasonRef}
              className={`field__input ${styles.reasonInput}`}
              aria-describedby="admin-confirm-reason-hint"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={2}
            />
          </label>
          <div className={styles.reasonMeta} id="admin-confirm-reason-hint">
            <span>{ru.admin.reasonHint}</span>
            <span className="tnum">{ru.admin.reasonCounter(reason.length)}</span>
          </div>
        </div>
      )}
      {error && (
        <p className="alert alert--error" role="alert">
          {ru.admin.actionError}
        </p>
      )}
      <div className={styles.confirmActions}>
        <button
          ref={confirmRef}
          className={confirmButton}
          type="button"
          disabled={pending || (needsReason && !reason.trim())}
          onClick={onRun}
        >
          {pending ? ru.admin.saving : ru.game.confirm}
        </button>
        <button
          className="button button--ghost button--small"
          type="button"
          disabled={pending}
          onClick={onCancel}
        >
          {ru.friends.cancel}
        </button>
      </div>
    </div>
  );
}
