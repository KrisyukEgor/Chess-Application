import { useState } from 'react';

import { useAdminActions, useAdminUsers } from '@/features/admin/model/use-admin';
import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { ConfirmBanner, type Pending } from './ConfirmBanner';
import { UsersTable } from './UsersTable';

type Actions = ReturnType<typeof useAdminActions>;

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
          period={period}
        />
      )}
    </>
  );
}
