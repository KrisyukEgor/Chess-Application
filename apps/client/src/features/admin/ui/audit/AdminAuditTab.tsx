import { useState } from 'react';

import { AUDIT_PAGE_SIZE } from '@/entities/admin';
import { adminActionLabel } from '@/features/admin/model/labels';
import { useAudit } from '@/features/admin/model/use-admin';
import styles from '@/features/admin/ui/AdminPanel.module.css';
import { EmptyState, SkeletonRows, ZoneError } from '@/features/admin/ui/shared';
import { getLocale, ru } from '@/shared/i18n';

function formatDateTime(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function AdminAuditTab() {
  const [page, setPage] = useState(1);
  const audit = useAudit(page);
  const locale = getLocale();
  const entries = audit.data ?? [];
  const hasNext = entries.length >= AUDIT_PAGE_SIZE;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>{ru.admin.audit}</caption>
        <thead>
          <tr>
            <th scope="col">{ru.admin.date}</th>
            <th scope="col">{ru.admin.actionLabel}</th>
            <th scope="col">{ru.admin.details}</th>
          </tr>
        </thead>
        <tbody>
          {audit.isLoading && <SkeletonRows />}
          {audit.error ? (
            <tr>
              <td colSpan={3}>
                <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
              </td>
            </tr>
          ) : null}
          {!audit.isLoading && !audit.error && entries.length === 0 && (
            <tr>
              <td colSpan={3}>
                <EmptyState title={ru.admin.auditEmpty} hint={ru.admin.auditEmptyHint} />
              </td>
            </tr>
          )}
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td data-label={ru.admin.date} className={styles.dateCell}>
                <time dateTime={entry.createdAt} className="tnum">
                  {formatDateTime(entry.createdAt, locale)}
                </time>
              </td>
              <td data-label={ru.admin.actionLabel}>
                <span className={styles.auditAction}>{adminActionLabel(entry.action)}</span>
              </td>
              <td data-label={ru.admin.details}>
                <span className={styles.auditPair}>
                  {entry.actorId} → {entry.targetId ?? '—'}
                </span>
                {entry.reason && (
                  <span className={styles.auditReason}>
                    {ru.admin.reason}: {entry.reason}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {audit.data && (page > 1 || hasNext) && (
        <div className={styles.pager}>
          <span className={styles.pagerInfo}>{ru.admin.pageNumber(page)}</span>
          <div className={styles.pagerActions}>
            <button
              className="button button--ghost button--small"
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              {ru.history.prev}
            </button>
            <button
              className="button button--ghost button--small"
              type="button"
              disabled={!hasNext}
              onClick={() => setPage((value) => value + 1)}
            >
              {ru.history.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
