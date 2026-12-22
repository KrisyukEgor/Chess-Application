import styles from '@/features/admin/ui/AdminPanel.module.css';
import { ru } from '@/shared/i18n';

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

export function EmptyState({
  title,
  hint,
  actionLabel,
  onAction,
}: {
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>{title}</p>
      {hint && <p className={styles.emptyHint}>{hint}</p>}
      {actionLabel && onAction && (
        <button className="button button--ghost button--small" type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 3, columns = 3 }: { rows?: number; columns?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, row) => (
        <tr className={styles.skeletonRow} aria-hidden="true" key={row}>
          <td colSpan={columns}>
            <div className={styles.skeletonCells}>
              <span />
              <span />
              <span />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}
