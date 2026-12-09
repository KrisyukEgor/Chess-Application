import { useAudit } from '@/features/admin/model/use-admin';
import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';

const AUDIT_ACTIONS: Record<string, string> = {
  block: ru.admin.block,
  unblock: ru.admin.unblock,
  logout: ru.admin.logout,
};

export function AdminAuditTab({
  active,
  period,
}: {
  active: boolean;
  period: AdminPeriodState;
}) {
  const audit = useAudit();

  if (!active) return null;

  return (
    <div className={styles.table} id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit">
      <div className={`${styles.headRow} ${styles.auditRow}`}>
        <span>{ru.admin.date}</span>
        <span>{ru.admin.actionLabel}</span>
        <span>{ru.admin.details}</span>
      </div>
      {audit.isLoading && <SkeletonRows />}
      {audit.error && (
        <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
      )}
      {audit.data?.length === 0 && (
        <EmptyJournal
          message={ru.admin.emptyFor(period.periodName)}
          canExtendPeriod={period.period !== '30'}
          onExtendPeriod={() => period.setPeriod('30')}
        />
      )}
      {audit.data?.map((entry) => (
        <div className={`${styles.row} ${styles.auditRow}`} key={entry.id}>
          <time className="admin-ledger-row__date tnum">
            {entry.createdAt.slice(0, 16).replace('T', ' ')}
          </time>
          <span>{AUDIT_ACTIONS[entry.action] ?? entry.action}</span>
          <span className="admin-ledger-row__details">
            {entry.actorId} → {entry.targetId ?? '—'}
            {entry.reason ? ` · ${ru.admin.reason}: ${entry.reason}` : ''}
          </span>
        </div>
      ))}
    </div>
  );
}
