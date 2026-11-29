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

const AUDIT_ACTIONS: Record<string, string> = {
  block: ru.admin.block,
  unblock: ru.admin.unblock,
  logout: ru.admin.logout,
};

export function AdminPanel() {
  const { data: user } = useSession();
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<{ id: string; action: PendingAction } | null>(null);
  const [period, setPeriod] = useState<'7' | '30' | '90' | 'custom'>('7');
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

  const actionPending =
    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;

  return (
    <div className="admin">
      <section className="panel">
        <h2 className="panel__title">{ru.admin.users}</h2>
        <label className="field">
          <span className="field__label">{ru.admin.reason}</span>
          <input
            className="field__input"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
          />
        </label>
        <p className="room-hint">{ru.admin.reasonHint}</p>
        {(actions.block.error || actions.unblock.error || actions.logout.error) && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}
        {users.isLoading && <p className="page-loader">{ru.common.loading}</p>}
        {users.error && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}
        {users.data?.items.length === 0 && <p className="room-hint">{ru.admin.empty}</p>}
        {users.data?.items.map((item) => {
          const isConfirming = confirm?.id === item.id;
          const confirmLabel =
            confirm?.action === 'block'
              ? ru.admin.block
              : confirm?.action === 'unblock'
                ? ru.admin.unblock
                : ru.admin.logout;
          return (
            <div className="friend-row" key={item.id}>
              <span className="friend-row__name">{item.username}</span>
              <span className="friend-row__status">
                {item.active ? ru.admin.active : ru.admin.blocked}
              </span>
              {isConfirming && confirm ? (
                <div className="actions">
                  <p className="room-hint">
                    {confirmLabel}: {item.username}
                  </p>
                  <button
                    className="button button--danger button--small"
                    type="button"
                    disabled={!reason || actionPending}
                    onClick={() => {
                      if (confirm.action === 'block') {
                        actions.block.mutate({ id: item.id, reason });
                      } else if (confirm.action === 'unblock') {
                        actions.unblock.mutate({ id: item.id, reason });
                      } else {
                        actions.logout.mutate({ id: item.id, reason });
                      }
                      setConfirm(null);
                    }}
                  >
                    {ru.game.confirm}
                  </button>
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    onClick={() => setConfirm(null)}
                  >
                    {ru.friends.cancel}
                  </button>
                </div>
              ) : (
                <div className="actions">
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    disabled={!reason}
                    onClick={() => setConfirm({ id: item.id, action: item.active ? 'block' : 'unblock' })}
                  >
                    {item.active ? ru.admin.block : ru.admin.unblock}
                  </button>
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    disabled={!reason}
                    onClick={() => setConfirm({ id: item.id, action: 'logout' })}
                  >
                    {ru.admin.logout}
                  </button>
                </div>
              )}
            </div>
          );
        })}
        <div className="actions">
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
          <span className="friend-row__status" style={{ fontVariantNumeric: 'tabular-nums' }}>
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
      </section>

      <section className="panel">
        <h2 className="panel__title">{ru.admin.settings}</h2>
        {settings.isLoading && <p className="page-loader">{ru.common.loading}</p>}
        {settings.error && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}
        {settings.data && (
          <form
            className="form"
            onSubmit={handleSubmit((values) => actions.settings.mutate(values))}
          >
            {(['maxObservers', 'roomTtlMinutes', 'notificationRetentionDays', 'mailDailyLimit'] as const).map(
              (key) => (
                <label className="field" key={key}>
                  <span className="field__label">{ru.admin.settingKeys[key]}</span>
                  <input
                    className="field__input"
                    type="number"
                    {...register(key, { valueAsNumber: true })}
                  />
                </label>
              ),
            )}
            <button className="button" type="submit" disabled={actions.settings.isPending}>
              {ru.profile.save}
            </button>
          </form>
        )}
        {actions.settings.isSuccess && (
          <p className="alert alert--success">{ru.profile.saved}</p>
        )}
        {actions.settings.error && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">{ru.admin.stats}</h2>
        <div className="filter-form">
          <label className="field">
            <span className="field__label">{ru.admin.period}</span>
            <select
              className="field__input"
              value={period}
              onChange={(event) => setPeriod(event.target.value as typeof period)}
            >
              <option value="7">{ru.admin.periodDays(7)}</option>
              <option value="30">{ru.admin.periodDays(30)}</option>
              <option value="90">{ru.admin.periodDays(90)}</option>
              <option value="custom">{ru.admin.customPeriod}</option>
            </select>
          </label>
          {period === 'custom' && (
            <>
              <label className="field">
                <span className="field__label">{ru.admin.from}</span>
                <input
                  className="field__input"
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">{ru.admin.to}</span>
                <input
                  className="field__input"
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </label>
            </>
          )}
        </div>
        {customIncomplete && <p className="room-hint">{ru.admin.periodHint}</p>}
        {stats.isLoading && <p className="page-loader">{ru.common.loading}</p>}
        {stats.error && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}
        {!customIncomplete && stats.data && (
          <dl className="profile">
            <dt>{ru.admin.registrations}</dt>
            <dd>{stats.data.registrations}</dd>
            <dt>{ru.profile.games}</dt>
            <dd>{stats.data.games}</dd>
            <dt>{ru.admin.blocked}</dt>
            <dd>{stats.data.blocked}</dd>
          </dl>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">{ru.admin.audit}</h2>
        {audit.isLoading && <p className="page-loader">{ru.common.loading}</p>}
        {audit.error && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}
        {audit.data?.length === 0 && <p className="room-hint">{ru.admin.empty}</p>}
        {audit.data?.map((entry) => (
          <div className="history-item" key={entry.id}>
            <span className="history-item__date" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {entry.createdAt.slice(0, 16).replace('T', ' ')}
            </span>
            <span>{AUDIT_ACTIONS[entry.action] ?? entry.action}</span>
            <span className="history-item__meta">
              {entry.actorId} → {entry.targetId ?? '—'}
              {entry.reason ? ` · ${ru.admin.reason}: ${entry.reason}` : ''}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
