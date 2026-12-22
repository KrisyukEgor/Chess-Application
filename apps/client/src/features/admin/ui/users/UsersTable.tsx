import type { AdminUserDto } from '@chess/shared';
import type { Dispatch, SetStateAction } from 'react';

import type { Pending } from '@/features/admin/model/types';
import styles from '@/features/admin/ui/AdminPanel.module.css';
import { EmptyState, SkeletonRows, ZoneError } from '@/features/admin/ui/shared';
import { ru } from '@/shared/i18n';

type UsersQuery = {
  data?: { items: AdminUserDto[]; total: number; page: number; pages: number };
  isLoading: boolean;
  error: unknown;
  refetch: () => unknown;
};

export function UsersTable({
  users,
  page,
  setPage,
  currentUserId,
  filtersActive,
  onResetFilters,
  onConfirm,
  onClearConfirm,
}: {
  users: UsersQuery;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  currentUserId: string;
  filtersActive: boolean;
  onResetFilters: () => void;
  onConfirm: (pending: Pending, trigger: HTMLButtonElement) => void;
  onClearConfirm: () => void;
}) {
  const items = users.data?.items ?? [];
  const pages = users.data?.pages ?? 1;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>{ru.admin.users}</caption>
        <thead>
          <tr>
            <th scope="col">{ru.admin.player}</th>
            <th scope="col">{ru.admin.status}</th>
            <th scope="col" className={styles.thEnd}>
              {ru.admin.actionLabel}
            </th>
          </tr>
        </thead>
        <tbody>
          {users.isLoading && <SkeletonRows />}
          {users.error ? (
            <tr>
              <td colSpan={3}>
                <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
              </td>
            </tr>
          ) : null}
          {!users.isLoading && !users.error && items.length === 0 && (
            <tr>
              <td colSpan={3}>
                <EmptyState
                  title={filtersActive ? ru.admin.usersEmptyFiltered : ru.admin.usersEmpty}
                  actionLabel={filtersActive ? ru.admin.resetFilters : undefined}
                  onAction={filtersActive ? onResetFilters : undefined}
                />
              </td>
            </tr>
          )}
          {items.map((item) => {
            const isProtected = item.role === 'admin' || item.id === currentUserId;
            return (
              <tr key={item.id}>
                <td data-label={ru.admin.player}>
                  <span className={styles.playerCell}>
                    <span className={styles.username}>{item.username}</span>
                    {item.role === 'admin' && (
                      <span className={styles.roleBadge}>{ru.home.roleAdmin}</span>
                    )}
                  </span>
                </td>
                <td data-label={ru.admin.status}>
                  <span className={styles.statusCell}>
                    <span
                      className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}
                    >
                      {item.active ? ru.admin.active : ru.admin.blocked}
                    </span>
                    {!item.active && item.blockedReason && (
                      <span className={styles.blockedReason} title={item.blockedReason}>
                        {item.blockedReason}
                      </span>
                    )}
                  </span>
                </td>
                <td data-label={ru.admin.actionLabel} className={styles.tdActions}>
                  {isProtected ? (
                    <span
                      className={styles.protectedNote}
                      title={ru.admin.protectedAccount}
                      aria-label={ru.admin.protectedAccount}
                    >
                      {ru.admin.protectedShort}
                    </span>
                  ) : (
                    <span className={styles.actions}>
                      <button
                        className={`button button--ghost button--small${item.active ? ` ${styles.dangerAction}` : ''}`}
                        type="button"
                        onClick={(event) =>
                          onConfirm(
                            {
                              id: item.id,
                              username: item.username,
                              action: item.active ? 'block' : 'unblock',
                            },
                            event.currentTarget,
                          )
                        }
                      >
                        {item.active ? ru.admin.block : ru.admin.unblock}
                      </button>
                      <button
                        className="button button--ghost button--small"
                        type="button"
                        onClick={(event) =>
                          onConfirm(
                            { id: item.id, username: item.username, action: 'logout' },
                            event.currentTarget,
                          )
                        }
                      >
                        {ru.admin.logout}
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {users.data && (
        <div className={styles.pager}>
          <span className={styles.pagerInfo}>
            {ru.admin.pageOf(page, pages)}
            <span aria-hidden="true"> · </span>
            {ru.admin.totalUsers(users.data.total)}
          </span>
          <div className={styles.pagerActions}>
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
            <button
              className="button button--ghost button--small"
              type="button"
              disabled={!users.data || page >= pages}
              onClick={() => {
                setPage((value) => value + 1);
                onClearConfirm();
              }}
            >
              {ru.history.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
