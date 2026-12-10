import type { Dispatch, SetStateAction } from 'react';

import { useAdminUsers } from '@/features/admin/model/use-admin';
import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
import type { Pending } from './ConfirmBanner';

type UsersQuery = ReturnType<typeof useAdminUsers>;

export function UsersTable({
  users,
  page,
  setPage,
  onConfirm,
  onClearConfirm,
  period,
}: {
  users: UsersQuery;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  onConfirm: (pending: Pending) => void;
  onClearConfirm: () => void;
  period: AdminPeriodState;
}) {
  return (
    <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
      <div className={styles.headRow}>
        <span>{ru.admin.player}</span>
        <span>{ru.admin.status}</span>
        <span>{ru.admin.actionLabel}</span>
      </div>
      {users.isLoading && <SkeletonRows />}
      {users.error && (
        <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
      )}
      {users.data?.items.length === 0 && (
        <EmptyJournal
          message={ru.admin.emptyFor(period.periodName)}
          canExtendPeriod={period.period !== '30'}
          onExtendPeriod={() => period.setPeriod('30')}
        />
      )}
      {users.data?.items.map((item) => (
        <div className={styles.row} key={item.id}>
          <span>{item.username}</span>
          <span className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}>
            {item.active ? ru.admin.active : ru.admin.blocked}
          </span>
          <span className={styles.actions}>
            <button
              className="button button--ghost button--small"
              type="button"
              onClick={() =>
                onConfirm({
                  id: item.id,
                  username: item.username,
                  action: item.active ? 'block' : 'unblock',
                })
              }
            >
              {item.active ? ru.admin.block : ru.admin.unblock}
            </button>
            <button
              className="button button--ghost button--small"
              type="button"
              onClick={() => onConfirm({ id: item.id, username: item.username, action: 'logout' })}
            >
              {ru.admin.logout}
            </button>
          </span>
        </div>
      ))}
      <div className={styles.pager}>
        <button
          className="button button--ghost button--small"
          type="button"
          disabled={page <= 1}
          onClick={() => {
            setPage((value) => value - 1);
            onClearConfirm();
          }}
        >
          {ru.history.prev}
        </button>
        <span className="tnum">
          {page} / {users.data?.pages ?? page} · {users.data?.total ?? 0}
        </span>
        <button
          className="button button--ghost button--small"
          type="button"
          disabled={!users.data || page >= users.data.pages}
          onClick={() => {
            setPage((value) => value + 1);
            onClearConfirm();
          }}
        >
          {ru.history.next}
        </button>
      </div>
    </div>
  );
}
