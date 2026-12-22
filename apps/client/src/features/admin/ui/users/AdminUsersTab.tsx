import { useEffect, useRef, useState } from 'react';

import type { Pending } from '@/features/admin/model/types';
import type { AdminActions } from '@/features/admin/model/use-admin';
import { useAdminUsers } from '@/features/admin/model/use-admin';
import styles from '@/features/admin/ui/AdminPanel.module.css';
import { ru } from '@/shared/i18n';
import { useDebounce } from '@/shared/lib';

import { ConfirmBanner } from './ConfirmBanner';
import { UsersTable } from './UsersTable';

type StatusFilter = 'all' | 'active' | 'blocked';

export function AdminUsersTab({
  actions,
  currentUserId,
}: {
  actions: AdminActions;
  currentUserId: string;
}) {
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [blockedFilter, setBlockedFilter] = useState<StatusFilter>('all');
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [done, setDone] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const debouncedQuery = useDebounce(query.trim(), 250);

  const users = useAdminUsers({
    page,
    query: debouncedQuery || undefined,
    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
  });

  useEffect(() => {
    if (users.data && page > users.data.pages) setPage(users.data.pages);
  }, [users.data, page]);

  const needsReason = confirm !== null && confirm.action !== 'logout';
  const actionPending =
    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;
  const filtersActive = Boolean(query.trim()) || blockedFilter !== 'all';

  const focusTrigger = () => {
    if (triggerRef.current?.isConnected) triggerRef.current.focus();
  };

  const openConfirm = (target: Pending, trigger: HTMLButtonElement) => {
    triggerRef.current = trigger;
    actions.block.reset();
    actions.unblock.reset();
    actions.logout.reset();
    setReason('');
    setDone(false);
    setConfirm(target);
  };

  const closeConfirm = () => {
    setConfirm(null);
    setReason('');
    focusTrigger();
  };

  const runAction = (target: Pending) => {
    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
    const doneHandlers = {
      onSuccess: () => {
        setConfirm(null);
        setReason('');
        setDone(true);
        focusTrigger();
      },
    };
    if (target.action === 'block') actions.block.mutate(input, doneHandlers);
    else if (target.action === 'unblock') actions.unblock.mutate(input, doneHandlers);
    else actions.logout.mutate(input, doneHandlers);
  };

  const resetFilters = () => {
    setQuery('');
    setBlockedFilter('all');
    setPage(1);
  };

  return (
    <>
      <div className={styles.filters}>
        <input
          className={`field__input ${styles.control}`}
          type="search"
          aria-label={ru.admin.searchPlaceholder}
          placeholder={ru.admin.searchPlaceholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
        />
        <select
          className={`field__input ${styles.control}`}
          aria-label={ru.admin.status}
          value={blockedFilter}
          onChange={(event) => {
            setBlockedFilter(event.target.value as StatusFilter);
            setPage(1);
          }}
        >
          <option value="all">{ru.admin.statusAll}</option>
          <option value="active">{ru.admin.active}</option>
          <option value="blocked">{ru.admin.blocked}</option>
        </select>
      </div>
      {confirm && (
        <ConfirmBanner
          confirm={confirm}
          reason={reason}
          setReason={setReason}
          needsReason={needsReason}
          pending={actionPending}
          error={Boolean(actionError)}
          onRun={() => runAction(confirm)}
          onCancel={closeConfirm}
        />
      )}
      <p className={styles.srOnly} role="status" aria-live="polite">
        {done ? ru.admin.actionDone : ''}
      </p>
      <UsersTable
        users={users}
        page={page}
        setPage={setPage}
        currentUserId={currentUserId}
        filtersActive={filtersActive}
        onResetFilters={resetFilters}
        onConfirm={openConfirm}
        onClearConfirm={() => setConfirm(null)}
      />
    </>
  );
}
