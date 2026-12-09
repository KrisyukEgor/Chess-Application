import type { Dispatch, SetStateAction } from 'react';
import { useState } from 'react';

import { useAdminActions, useAdminUsers } from '@/features/admin/model/use-admin';
import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';

type PendingAction = 'block' | 'unblock' | 'logout';
type Pending = { id: string; username: string; action: PendingAction };
type Actions = ReturnType<typeof useAdminActions>;
type UsersQuery = ReturnType<typeof useAdminUsers>;

const AUDIT_ACTIONS: Record<string, string> = {
  block: ru.admin.block,
  unblock: ru.admin.unblock,
  logout: ru.admin.logout,
};

function ConfirmBanner({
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

function UsersTable({
  users,
  page,
  setPage,
  onConfirm,
  onClearConfirm,
  periodName,
  canExtendPeriod,
  onExtendPeriod,
}: {
  users: UsersQuery;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  onConfirm: (pending: Pending) => void;
  onClearConfirm: () => void;
  periodName: string;
  canExtendPeriod: boolean;
  onExtendPeriod: () => void;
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
          message={ru.admin.emptyFor(periodName)}
          canExtendPeriod={canExtendPeriod}
          onExtendPeriod={onExtendPeriod}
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

export function AdminUsersTab({
  active,
  period,
  actions,
}: {
  active: boolean;
  period: AdminPeriodState;
  actions: Actions;
}) {
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [blockedFilter, setBlockedFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [confirm, setConfirm] = useState<Pending | null>(null);

  const users = useAdminUsers({
    page,
    query: query.trim() || undefined,
    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
  });

  const needsReason = confirm?.action === 'block' || confirm?.action === 'unblock';
  const actionPending =
    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;

  const runAction = (target: Pending) => {
    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
    const done = { onSuccess: () => setConfirm(null) };
    if (target.action === 'block') actions.block.mutate(input, done);
    else if (target.action === 'unblock') actions.unblock.mutate(input, done);
    else actions.logout.mutate(input, done);
  };

  return (
    <>
      {active && (
        <div className={styles.filters}>
          <input
            className="field__input"
            type="search"
            aria-label={ru.admin.player}
            placeholder={ru.admin.player}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
          <select
            className="field__input"
            aria-label={ru.admin.status}
            value={blockedFilter}
            onChange={(event) => {
              setBlockedFilter(event.target.value as 'all' | 'active' | 'blocked');
              setPage(1);
            }}
          >
            <option value="all">{ru.admin.status}: —</option>
            <option value="active">{ru.admin.active}</option>
            <option value="blocked">{ru.admin.blocked}</option>
          </select>
        </div>
      )}
      {confirm && (
        <ConfirmBanner
          confirm={confirm}
          reason={reason}
          setReason={setReason}
          needsReason={needsReason}
          pending={actionPending}
          error={Boolean(actionError)}
          onRun={() => runAction(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}
      {active && (
        <UsersTable
          users={users}
          page={page}
          setPage={setPage}
          onConfirm={setConfirm}
          onClearConfirm={() => setConfirm(null)}
          periodName={period.periodName}
          canExtendPeriod={period.period !== '30'}
          onExtendPeriod={() => period.setPeriod('30')}
        />
      )}
    </>
  );
}
