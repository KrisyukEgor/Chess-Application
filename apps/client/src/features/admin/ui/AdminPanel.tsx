import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import type { AdminStatsParams } from '@/entities/admin';
import { useSession } from '@/entities/user';
import {
  useAdminActions,
  useAdminStats,
  useAdminUsers,
  useAudit,
  useSettings,
} from '@/features/admin/model/use-admin';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';

type SettingsForm = {
  maxObservers: number;
  roomTtlMinutes: number;
  notificationRetentionDays: number;
  mailDailyLimit: number;
};

type PendingAction = 'block' | 'unblock' | 'logout';
type Pending = { id: string; username: string; action: PendingAction };
type Period = '7' | '30' | '90' | 'custom';

const AUDIT_ACTIONS: Record<string, string> = {
  block: ru.admin.block,
  unblock: ru.admin.unblock,
  logout: ru.admin.logout,
};

function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="admin-ledger-error" role="alert">
      <span>{message}</span>
      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
        {ru.admin.retry}
      </button>
    </div>
  );
}

export function AdminPanel() {
  const { data: user } = useSession();
  const [tab, setTab] = useState<'users' | 'audit'>('users');
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [blockedFilter, setBlockedFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [period, setPeriod] = useState<Period>('7');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const users = useAdminUsers({
    page,
    query: query.trim() || undefined,
    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
  });
  const audit = useAudit();
  const settings = useSettings();
  const customIncomplete = period === 'custom' && (!from || !to);
  const statsParams: AdminStatsParams =
    period === 'custom' && from && to
      ? {
          from: new Date(`${from}T00:00:00.000Z`).toISOString(),
          to: new Date(`${to}T23:59:59.999Z`).toISOString(),
        }
      : { days: (period === 'custom' ? 7 : Number(period)) as 7 | 30 | 90 };
  const stats = useAdminStats(statsParams);
  const actions = useAdminActions();
  const { register, handleSubmit, reset } = useForm<SettingsForm>();

  useEffect(() => {
    if (settings.data) reset(settings.data);
  }, [settings.data, reset]);

  if (user?.role !== 'admin') {
    return <p className="alert alert--error">{ru.admin.forbidden}</p>;
  }

  const periodName =
    period === 'custom'
      ? from && to
        ? `${from} — ${to}`
        : ru.admin.periodDays(7)
      : ru.admin.periodDays(Number(period));
  const needsReason = confirm?.action === 'block' || confirm?.action === 'unblock';
  const actionPending =
    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;
  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));

  const runAction = (target: Pending) => {
    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
    const done = { onSuccess: () => setConfirm(null) };
    if (target.action === 'block') actions.block.mutate(input, done);
    else if (target.action === 'unblock') actions.unblock.mutate(input, done);
    else actions.logout.mutate(input, done);
  };

  const skeletonRows = (
    <>
      <div className="skeleton-row" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="skeleton-row" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="skeleton-row" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </>
  );

  const emptyJournal = (
    <div className="admin-ledger-empty">
      <p>{ru.admin.emptyFor(periodName)}</p>
      {period !== '30' && (
        <button
          className="button button--ghost button--small"
          type="button"
          onClick={() => setPeriod('30')}
        >
          {ru.admin.periodDays(30)}
        </button>
      )}
    </div>
  );

  return (
    <div className={styles.root}>
      <section className={styles.kpiGrid} aria-label={ru.admin.stats}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>{ru.admin.period}</span>
          <select
            className="field__input"
            aria-label={ru.admin.period}
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
          >
            <option value="7">{ru.admin.periodDays(7)}</option>
            <option value="30">{ru.admin.periodDays(30)}</option>
            <option value="90">{ru.admin.periodDays(90)}</option>
            <option value="custom">{ru.admin.customPeriod}</option>
          </select>
          {period === 'custom' && (
            <div className={styles.dates}>
              <input
                className="field__input"
                type="date"
                aria-label={ru.admin.from}
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
              <span aria-hidden="true">—</span>
              <input
                className="field__input"
                type="date"
                aria-label={ru.admin.to}
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </div>
          )}
        </div>
        {(
          [
            [ru.admin.registrations, stats.data?.registrations, false],
            [ru.profile.games, stats.data?.games, false],
            [ru.admin.blocked, stats.data?.blocked, true],
          ] as const
        ).map(([label, value, isDanger]) => (
          <div className={styles.kpiCard} key={label}>
            <span className={styles.kpiLabel}>{label}</span>
            <strong
              className={`${styles.kpiValue}${isDanger && (value ?? 0) > 0 ? ` ${styles.kpiValueDanger}` : ''}`}
            >
              {stats.isLoading ? (
                <span className="admin-ledger-skeleton" aria-hidden="true" />
              ) : customIncomplete || value === undefined ? (
                '—'
              ) : (
                value
              )}
            </strong>
          </div>
        ))}
      </section>
      {customIncomplete && <p className="room-hint">{ru.admin.periodHint}</p>}
      {stats.error && (
        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
      )}

      <div className={styles.mainGrid}>
        <section className={styles.card}>
          <div className={styles.tabs} role="tablist" aria-label={ru.admin.journal}>
            <button
              className={`${styles.tab}${tab === 'users' ? ` ${styles.tabActive}` : ''}`}
              id="admin-tab-users"
              type="button"
              role="tab"
              aria-selected={tab === 'users'}
              aria-controls="admin-panel-users"
              onClick={() => setTab('users')}
            >
              {ru.admin.users}
            </button>
            <button
              className={`${styles.tab}${tab === 'audit' ? ` ${styles.tabActive}` : ''}`}
              id="admin-tab-audit"
              type="button"
              role="tab"
              aria-selected={tab === 'audit'}
              aria-controls="admin-panel-audit"
              onClick={() => setTab('audit')}
            >
              {ru.admin.audit}
            </button>
          </div>

          {tab === 'users' && (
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
            <div className={styles.confirmBanner}>
              <span className={styles.confirmLabel}>
                {actionError ? (
                  <span>
                    {ru.admin.actionError}{' '}
                    <button
                      className="button button--ghost button--small"
                      type="button"
                      disabled={actionPending}
                      onClick={() => runAction(confirm)}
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
                disabled={actionPending || (needsReason && !reason.trim())}
                onClick={() => runAction(confirm)}
              >
                {ru.game.confirm}
              </button>
              <button
                className="button button--ghost button--small"
                type="button"
                disabled={actionPending}
                onClick={() => setConfirm(null)}
              >
                {ru.friends.cancel}
              </button>
            </div>
          )}

          {tab === 'users' ? (
            <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
              <div className={styles.headRow}>
                <span>{ru.admin.player}</span>
                <span>{ru.admin.status}</span>
                <span>{ru.admin.actionLabel}</span>
              </div>
              {users.isLoading && skeletonRows}
              {users.error && (
                <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
              )}
              {users.data?.items.length === 0 && emptyJournal}
              {users.data?.items.map((item) => (
                <div className={styles.row} key={item.id}>
                  <span>{item.username}</span>
                  <span
                    className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}
                  >
                    {item.active ? ru.admin.active : ru.admin.blocked}
                  </span>
                  <span className={styles.actions}>
                    <button
                      className="button button--ghost button--small"
                      type="button"
                      onClick={() =>
                        setConfirm({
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
                      onClick={() =>
                        setConfirm({ id: item.id, username: item.username, action: 'logout' })
                      }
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
                    setConfirm(null);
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
                    setConfirm(null);
                  }}
                >
                  {ru.history.next}
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.table} id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit">
              <div className={`${styles.headRow} ${styles.auditRow}`}>
                <span>{ru.admin.date}</span>
                <span>{ru.admin.actionLabel}</span>
                <span>{ru.admin.details}</span>
              </div>
              {audit.isLoading && skeletonRows}
              {audit.error && (
                <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
              )}
              {audit.data?.length === 0 && emptyJournal}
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
          )}
        </section>

        <section className={styles.card}>
          <h2 className="panel__title">{ru.admin.settings}</h2>
          {settings.isLoading && (
            <div className="skeleton-row" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          )}
          {settings.error && (
            <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
          )}
          {settings.data && (
            <form className="form" onSubmit={saveSettings}>
              {(
                [
                  'maxObservers',
                  'roomTtlMinutes',
                  'notificationRetentionDays',
                  'mailDailyLimit',
                ] as const
              ).map((key) => (
                <label className="field" key={key}>
                  <span className="field__label">{ru.admin.settingKeys[key]}</span>
                  <input className="field__input" type="number" {...register(key, { valueAsNumber: true })} />
                </label>
              ))}
              <button className="button" type="submit" disabled={actions.settings.isPending}>
                {ru.profile.save}
              </button>
            </form>
          )}
          {actions.settings.isSuccess && (
            <p className="alert alert--success">{ru.profile.saved}</p>
          )}
          {actions.settings.error && (
            <ZoneError message={ru.admin.settingsError} onRetry={() => void saveSettings()} />
          )}
        </section>
      </div>
    </div>
  );
}
