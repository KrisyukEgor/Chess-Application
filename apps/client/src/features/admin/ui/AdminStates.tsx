import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';

export function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={styles.error} role="alert">
      <span>{message}</span>
      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
        {ru.admin.retry}
      </button>
    </div>
  );
}

export function SkeletonRows() {
  return (
    <>
      {[0, 1, 2].map((row) => (
        <div className={styles.skeletonRow} aria-hidden="true" key={row}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </>
  );
}

export function EmptyJournal({
  message,
  canExtendPeriod,
  onExtendPeriod,
}: {
  message: string;
  canExtendPeriod: boolean;
  onExtendPeriod: () => void;
}) {
  return (
    <div className={styles.empty}>
      <p>{message}</p>
      {canExtendPeriod && (
        <button
          className="button button--ghost button--small"
          type="button"
          onClick={onExtendPeriod}
        >
          {ru.admin.periodDays(30)}
        </button>
      )}
    </div>
  );
}
