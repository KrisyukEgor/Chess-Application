import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';

export type PendingAction = 'block' | 'unblock' | 'logout';
export type Pending = { id: string; username: string; action: PendingAction };

const AUDIT_ACTIONS: Record<string, string> = {
  block: ru.admin.block,
  unblock: ru.admin.unblock,
  logout: ru.admin.logout,
};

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
  return (
    <div className={styles.confirmBanner}>
      <span className={styles.confirmLabel}>
        {error ? (
          <span>
            {ru.admin.actionError}{' '}
            <button
              className="button button--ghost button--small"
              type="button"
              disabled={pending}
              onClick={onRun}
            >
              {ru.admin.retry}
            </button>
          </span>
        ) : (
          `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
        )}
      </span>
      {needsReason && (
        <input
          className={`field__input ${styles.confirmInput}`}
          aria-label={ru.admin.reason}
          placeholder={ru.admin.reason}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
        />
      )}
      <button
        className="button button--danger button--small"
        type="button"
        disabled={pending || (needsReason && !reason.trim())}
        onClick={onRun}
      >
        {ru.game.confirm}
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
  );
}
