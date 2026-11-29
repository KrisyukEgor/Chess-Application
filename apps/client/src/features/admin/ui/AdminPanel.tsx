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
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [period, setPeriod] = useState<Period>('7');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const users = useAdminUsers({ page });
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
    <div className="admin-ledger">
      <section className="admin-ledger-summary" aria-label={ru.admin.stats}>
        <div className="admin-ledger-summary__cell admin-ledger-summary__cell--period">
          <span className="admin-ledger-summary__label">{ru.admin.period}</span>
          <select
            className="field__input admin-ledger-summary__select"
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
            <div className="admin-ledger-summary__dates">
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
            [ru.admin.registrations, stats.data?.registrations],
            [ru.profile.games, stats.data?.games],
            [ru.admin.blocked, stats.data?.blocked],
          ] as const
        ).map(([label, value]) => (
          <div className="admin-ledger-summary__cell" key={label}>
            <span className="admin-ledger-summary__label">{label}</span>
            <strong className="admin-ledger-summary__value tnum">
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

      <div className="admin-ledger-canvas">
        <section className="admin-ledger-journal">
          <div className="admin-tabs" role="tablist" aria-label={ru.admin.journal}>
            <button
              className={`admin-tabs__tab${tab === 'users' ? ' admin-tabs__tab--active' : ''}`}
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
              className={`admin-tabs__tab${tab === 'audit' ? ' admin-tabs__tab--active' : ''}`}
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

          <div className="confirm-bar">
            <span className="confirm-bar__label">
              {actionError ? (
                <span className="confirm-bar__error">
                  {ru.admin.actionError}{' '}
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    disabled={!confirm || actionPending}
                    onClick={() => confirm && runAction(confirm)}
                  >
                    {ru.admin.retry}
                  </button>
                </span>
              ) : confirm ? (
                `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
              ) : (
                ru.admin.confirmHint
              )}
            </span>
            <input
              className="field__input confirm-bar__reason"
              aria-label={ru.admin.reason}
              placeholder={ru.admin.reason}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
            />
            <button
              className="button button--danger button--small"
              type="button"
              disabled={!confirm || actionPending || (needsReason && !reason.trim())}
              onClick={() => confirm && runAction(confirm)}
            >
              {ru.game.confirm}
            </button>
            <button
              className="button button--ghost button--small"
              type="button"
              disabled={!confirm || actionPending}
              onClick={() => setConfirm(null)}
            >
              {ru.friends.cancel}
            </button>
          </div>

          {tab === 'users' ? (
            <div className="admin-ledger-table" id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
              <div className="admin-ledger-head">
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
                <div className="admin-ledger-row" key={item.id}>
                  <span className="admin-ledger-row__player">{item.username}</span>
                  <span
                    className={`admin-ledger-row__status${item.active ? '' : ' admin-ledger-row__status--blocked'}`}
                  >
                    {item.active ? ru.admin.active : ru.admin.blocked}
                  </span>
                  <span className="admin-ledger-row__actions">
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
              <div className="admin-ledger-pager">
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
            <div className="admin-ledger-table" id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit">
              <div className="admin-ledger-head admin-ledger-head--audit">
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
                <div className="admin-ledger-row admin-ledger-row--audit" key={entry.id}>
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

        <section className="admin-ledger-sheet">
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
