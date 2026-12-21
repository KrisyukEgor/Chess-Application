# Changes — архив (2026-12-01…09)

## 2026-12-09 — Фаза 2: декомпозиция крупных компонентов

Три агента в непересекающихся зонах разбили `GameView` (501 → 133), `AdminPanel` (450 → 62), `FriendsPanel` (290 → 140) и `HistoryList` → 50 строки. Логика вынесена в `model/use-*`, повторяющиеся статусы и таблицы — в соседние `ui/`-файлы. Поведение сохранено: сверка i18n-ключей, ARIA, `role`, `WS_EVENTS` и CSS-классов до/после — 0 расхождений во всех четырёх слайсах.

Проверки: клиент 23/23, typecheck, сборка (чанк 406 kB), lint — зелёные.

### `apps/client/src/features/admin/model/use-admin-period.ts` — новый файл

```diff
@@ -0,0 +1,45 @@
+import { useState } from 'react';
+
+import type { AdminStatsParams } from '@/entities/admin';
+import { ru } from '@/shared/i18n';
+
+export type Period = '7' | '30' | '90' | 'custom';
+
+function buildStatsParams(period: Period, from: string, to: string): AdminStatsParams {
+  if (period === 'custom' && from && to) {
+    return {
+      from: new Date(`${from}T00:00:00.000Z`).toISOString(),
+      to: new Date(`${to}T23:59:59.999Z`).toISOString(),
+    };
+  }
+  const days = period === 'custom' ? 7 : Number(period);
+  return { days: days as 7 | 30 | 90 };
+}
+
+function formatPeriodName(period: Period, from: string, to: string) {
+  if (period === 'custom') {
+    if (from && to) return `${from} — ${to}`;
+    return ru.admin.periodDays(7);
+  }
+  return ru.admin.periodDays(Number(period));
+}
+
+export function useAdminPeriod() {
+  const [period, setPeriod] = useState<Period>('7');
+  const [from, setFrom] = useState('');
+  const [to, setTo] = useState('');
+
+  return {
+    period,
+    setPeriod,
+    from,
+    setFrom,
+    to,
+    setTo,
+    customIncomplete: period === 'custom' && (!from || !to),
+    statsParams: buildStatsParams(period, from, to),
+    periodName: formatPeriodName(period, from, to),
+  };
+}
+
+export type AdminPeriodState = ReturnType<typeof useAdminPeriod>;
```

### `apps/client/src/features/admin/ui/AdminAuditTab.tsx` — новый файл

```diff
@@ -0,0 +1,57 @@
+import { useAudit } from '@/features/admin/model/use-admin';
+import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
+import { ru } from '@/shared/i18n';
+
+import styles from './AdminPanel.module.css';
+import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
+
+const AUDIT_ACTIONS: Record<string, string> = {
+  block: ru.admin.block,
+  unblock: ru.admin.unblock,
+  logout: ru.admin.logout,
+};
+
+export function AdminAuditTab({
+  active,
+  period,
+}: {
+  active: boolean;
+  period: AdminPeriodState;
+}) {
+  const audit = useAudit();
+
+  if (!active) return null;
+
+  return (
+    <div className={styles.table} id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit">
+      <div className={`${styles.headRow} ${styles.auditRow}`}>
+        <span>{ru.admin.date}</span>
+        <span>{ru.admin.actionLabel}</span>
+        <span>{ru.admin.details}</span>
+      </div>
+      {audit.isLoading && <SkeletonRows />}
+      {audit.error && (
+        <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
+      )}
+      {audit.data?.length === 0 && (
+        <EmptyJournal
+          message={ru.admin.emptyFor(period.periodName)}
+          canExtendPeriod={period.period !== '30'}
+          onExtendPeriod={() => period.setPeriod('30')}
+        />
+      )}
+      {audit.data?.map((entry) => (
+        <div className={`${styles.row} ${styles.auditRow}`} key={entry.id}>
+          <time className="admin-ledger-row__date tnum">
+            {entry.createdAt.slice(0, 16).replace('T', ' ')}
+          </time>
+          <span>{AUDIT_ACTIONS[entry.action] ?? entry.action}</span>
+          <span className="admin-ledger-row__details">
+            {entry.actorId} → {entry.targetId ?? '—'}
+            {entry.reason ? ` · ${ru.admin.reason}: ${entry.reason}` : ''}
+          </span>
+        </div>
+      ))}
+    </div>
+  );
+}
```

### `apps/client/src/features/admin/ui/AdminKpiRow.tsx` — новый файл

```diff
@@ -0,0 +1,105 @@
+import type { ReactNode } from 'react';
+
+import { useAdminStats } from '@/features/admin/model/use-admin';
+import type { AdminPeriodState, Period } from '@/features/admin/model/use-admin-period';
+import { ru } from '@/shared/i18n';
+
+import styles from './AdminPanel.module.css';
+import { ZoneError } from './AdminStates';
+
+function KpiCard({
+  label,
+  value,
+  isDanger,
+  loading,
+  incomplete,
+}: {
+  label: string;
+  value: number | undefined;
+  isDanger: boolean;
+  loading: boolean;
+  incomplete: boolean;
+}) {
+  let content: ReactNode = value;
+  if (loading) content = <span className="admin-ledger-skeleton" aria-hidden="true" />;
+  else if (incomplete || value === undefined) content = '—';
+
+  const danger = isDanger && (value ?? 0) > 0;
+  return (
+    <div className={styles.kpiCard}>
+      <span className={styles.kpiLabel}>{label}</span>
+      <strong className={`${styles.kpiValue}${danger ? ` ${styles.kpiValueDanger}` : ''}`}>
+        {content}
+      </strong>
+    </div>
+  );
+}
+
+export function AdminKpiRow({ period }: { period: AdminPeriodState }) {
+  const stats = useAdminStats(period.statsParams);
+
+  return (
+    <>
+      <section className={styles.kpiGrid} aria-label={ru.admin.stats}>
+        <div className={styles.kpiCard}>
+          <span className={styles.kpiLabel}>{ru.admin.period}</span>
+          <select
+            className="field__input"
+            aria-label={ru.admin.period}
+            value={period.period}
+            onChange={(event) => period.setPeriod(event.target.value as Period)}
+          >
+            <option value="7">{ru.admin.periodDays(7)}</option>
+            <option value="30">{ru.admin.periodDays(30)}</option>
+            <option value="90">{ru.admin.periodDays(90)}</option>
+            <option value="custom">{ru.admin.customPeriod}</option>
+          </select>
+          {period.period === 'custom' && (
+            <div className={styles.dates}>
+              <input
+                className="field__input"
+                type="date"
+                aria-label={ru.admin.from}
+                value={period.from}
+                onChange={(event) => period.setFrom(event.target.value)}
+              />
+              <span aria-hidden="true">—</span>
+              <input
+                className="field__input"
+                type="date"
+                aria-label={ru.admin.to}
+                value={period.to}
+                onChange={(event) => period.setTo(event.target.value)}
+              />
+            </div>
+          )}
+        </div>
+        <KpiCard
+          label={ru.admin.registrations}
+          value={stats.data?.registrations}
+          isDanger={false}
+          loading={stats.isLoading}
+          incomplete={period.customIncomplete}
+        />
+        <KpiCard
+          label={ru.profile.games}
+          value={stats.data?.games}
+          isDanger={false}
+          loading={stats.isLoading}
+          incomplete={period.customIncomplete}
+        />
+        <KpiCard
+          label={ru.admin.blocked}
+          value={stats.data?.blocked}
+          isDanger
+          loading={stats.isLoading}
+          incomplete={period.customIncomplete}
+        />
+      </section>
+      {period.customIncomplete && <p className="room-hint">{ru.admin.periodHint}</p>}
+      {stats.error && (
+        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
+      )}
+    </>
+  );
+}
```

### `apps/client/src/features/admin/ui/AdminPanel.tsx` — изменён

```diff
@@ -1,204 +1,29 @@
-import { useEffect, useState } from 'react';
-import { useForm } from 'react-hook-form';
+import { useState } from 'react';
 
-import type { AdminStatsParams } from '@/entities/admin';
 import { useSession } from '@/entities/user';
-import {
-  useAdminActions,
-  useAdminStats,
-  useAdminUsers,
-  useAudit,
-  useSettings,
-} from '@/features/admin/model/use-admin';
+import { useAdminActions } from '@/features/admin/model/use-admin';
+import { useAdminPeriod } from '@/features/admin/model/use-admin-period';
 import { ru } from '@/shared/i18n';
 
+import { AdminAuditTab } from './AdminAuditTab';
+import { AdminKpiRow } from './AdminKpiRow';
 import styles from './AdminPanel.module.css';
-
-type SettingsForm = {
-  maxObservers: number;
-  roomTtlMinutes: number;
-  notificationRetentionDays: number;
-  mailDailyLimit: number;
-};
-
-type PendingAction = 'block' | 'unblock' | 'logout';
-type Pending = { id: string; username: string; action: PendingAction };
-type Period = '7' | '30' | '90' | 'custom';
-
-const AUDIT_ACTIONS: Record<string, string> = {
-  block: ru.admin.block,
-  unblock: ru.admin.unblock,
-  logout: ru.admin.logout,
-};
-
-function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
-  return (
-    <div className="admin-ledger-error" role="alert">
-      <span>{message}</span>
-      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
-        {ru.admin.retry}
-      </button>
-    </div>
-  );
-}
+import { AdminSettingsCard } from './AdminSettingsCard';
+import { AdminUsersTab } from './AdminUsersTab';
 
 export function AdminPanel() {
   const { data: user } = useSession();
   const [tab, setTab] = useState<'users' | 'audit'>('users');
-  const [reason, setReason] = useState('');
-  const [page, setPage] = useState(1);
-  const [query, setQuery] = useState('');
-  const [blockedFilter, setBlockedFilter] = useState<'all' | 'active' | 'blocked'>('all');
-  const [confirm, setConfirm] = useState<Pending | null>(null);
-  const [period, setPeriod] = useState<Period>('7');
-  const [from, setFrom] = useState('');
-  const [to, setTo] = useState('');
-  const users = useAdminUsers({
-    page,
-    query: query.trim() || undefined,
-    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
-  });
-  const audit = useAudit();
-  const settings = useSettings();
-  const customIncomplete = period === 'custom' && (!from || !to);
-  const statsParams: AdminStatsParams =
-    period === 'custom' && from && to
-      ? {
-          from: new Date(`${from}T00:00:00.000Z`).toISOString(),
-          to: new Date(`${to}T23:59:59.999Z`).toISOString(),
-        }
-      : { days: (period === 'custom' ? 7 : Number(period)) as 7 | 30 | 90 };
-  const stats = useAdminStats(statsParams);
+  const period = useAdminPeriod();
   const actions = useAdminActions();
-  const { register, handleSubmit, reset } = useForm<SettingsForm>();
-
-  useEffect(() => {
-    if (settings.data) reset(settings.data);
-  }, [settings.data, reset]);
 
   if (user?.role !== 'admin') {
     return <p className="alert alert--error">{ru.admin.forbidden}</p>;
   }
 
-  const periodName =
-    period === 'custom'
-      ? from && to
-        ? `${from} — ${to}`
-        : ru.admin.periodDays(7)
-      : ru.admin.periodDays(Number(period));
-  const needsReason = confirm?.action === 'block' || confirm?.action === 'unblock';
-  const actionPending =
-    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
-  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;
-  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));
-
-  const runAction = (target: Pending) => {
-    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
-    const done = { onSuccess: () => setConfirm(null) };
-    if (target.action === 'block') actions.block.mutate(input, done);
-    else if (target.action === 'unblock') actions.unblock.mutate(input, done);
-    else actions.logout.mutate(input, done);
-  };
-
-  const skeletonRows = (
-    <>
-      <div className="skeleton-row" aria-hidden="true">
-        <span />
-        <span />
-        <span />
-      </div>
-      <div className="skeleton-row" aria-hidden="true">
-        <span />
-        <span />
-        <span />
-      </div>
-      <div className="skeleton-row" aria-hidden="true">
-        <span />
-        <span />
-        <span />
-      </div>
-    </>
-  );
-
-  const emptyJournal = (
-    <div className="admin-ledger-empty">
-      <p>{ru.admin.emptyFor(periodName)}</p>
-      {period !== '30' && (
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          onClick={() => setPeriod('30')}
-        >
-          {ru.admin.periodDays(30)}
-        </button>
-      )}
-    </div>
-  );
-
   return (
     <div className={styles.root}>
-      <section className={styles.kpiGrid} aria-label={ru.admin.stats}>
-        <div className={styles.kpiCard}>
-          <span className={styles.kpiLabel}>{ru.admin.period}</span>
-          <select
-            className="field__input"
-            aria-label={ru.admin.period}
-            value={period}
-            onChange={(event) => setPeriod(event.target.value as Period)}
-          >
-            <option value="7">{ru.admin.periodDays(7)}</option>
-            <option value="30">{ru.admin.periodDays(30)}</option>
-            <option value="90">{ru.admin.periodDays(90)}</option>
-            <option value="custom">{ru.admin.customPeriod}</option>
-          </select>
-          {period === 'custom' && (
-            <div className={styles.dates}>
-              <input
-                className="field__input"
-                type="date"
-                aria-label={ru.admin.from}
-                value={from}
-                onChange={(event) => setFrom(event.target.value)}
-              />
-              <span aria-hidden="true">—</span>
-              <input
-                className="field__input"
-                type="date"
-                aria-label={ru.admin.to}
-                value={to}
-                onChange={(event) => setTo(event.target.value)}
-              />
-            </div>
-          )}
-        </div>
-        {(
-          [
-            [ru.admin.registrations, stats.data?.registrations, false],
-            [ru.profile.games, stats.data?.games, false],
-            [ru.admin.blocked, stats.data?.blocked, true],
-          ] as const
-        ).map(([label, value, isDanger]) => (
-          <div className={styles.kpiCard} key={label}>
-            <span className={styles.kpiLabel}>{label}</span>
-            <strong
-              className={`${styles.kpiValue}${isDanger && (value ?? 0) > 0 ? ` ${styles.kpiValueDanger}` : ''}`}
-            >
-              {stats.isLoading ? (
-                <span className="admin-ledger-skeleton" aria-hidden="true" />
-              ) : customIncomplete || value === undefined ? (
-                '—'
-              ) : (
-                value
-              )}
-            </strong>
-          </div>
-        ))}
-      </section>
-      {customIncomplete && <p className="room-hint">{ru.admin.periodHint}</p>}
-      {stats.error && (
-        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
-      )}
-
+      <AdminKpiRow period={period} />
       <div className={styles.mainGrid}>
         <section className={styles.card}>
           <div className={styles.tabs} role="tablist" aria-label={ru.admin.journal}>
@@ -226,224 +51,11 @@ export function AdminPanel() {
             </button>
           </div>
 
-          {tab === 'users' && (
-            <div className={styles.filters}>
-              <input
-                className="field__input"
-                type="search"
-                aria-label={ru.admin.player}
-                placeholder={ru.admin.player}
-                value={query}
-                onChange={(event) => {
-                  setQuery(event.target.value);
-                  setPage(1);
-                }}
-              />
-              <select
-                className="field__input"
-                aria-label={ru.admin.status}
-                value={blockedFilter}
-                onChange={(event) => {
-                  setBlockedFilter(event.target.value as 'all' | 'active' | 'blocked');
-                  setPage(1);
-                }}
-              >
-                <option value="all">{ru.admin.status}: —</option>
-                <option value="active">{ru.admin.active}</option>
-                <option value="blocked">{ru.admin.blocked}</option>
-              </select>
-            </div>
-          )}
-
-          {confirm && (
-            <div className={styles.confirmBanner}>
-              <span className={styles.confirmLabel}>
-                {actionError ? (
-                  <span>
-                    {ru.admin.actionError}{' '}
-                    <button
-                      className="button button--ghost button--small"
-                      type="button"
-                      disabled={actionPending}
-                      onClick={() => runAction(confirm)}
-                    >
-                      {ru.admin.retry}
-                    </button>
-                  </span>
-                ) : (
-                  `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
-                )}
-              </span>
-              {needsReason && (
-                <input
-                  className={`field__input ${styles.confirmInput}`}
-                  aria-label={ru.admin.reason}
-                  placeholder={ru.admin.reason}
-                  value={reason}
-                  onChange={(event) => setReason(event.target.value)}
-                  maxLength={500}
-                />
-              )}
-              <button
-                className="button button--danger button--small"
-                type="button"
-                disabled={actionPending || (needsReason && !reason.trim())}
-                onClick={() => runAction(confirm)}
-              >
-                {ru.game.confirm}
-              </button>
-              <button
-                className="button button--ghost button--small"
-                type="button"
-                disabled={actionPending}
-                onClick={() => setConfirm(null)}
-              >
-                {ru.friends.cancel}
-              </button>
-            </div>
-          )}
-
-          {tab === 'users' ? (
-            <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
-              <div className={styles.headRow}>
-                <span>{ru.admin.player}</span>
-                <span>{ru.admin.status}</span>
-                <span>{ru.admin.actionLabel}</span>
-              </div>
-              {users.isLoading && skeletonRows}
-              {users.error && (
-                <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
-              )}
-              {users.data?.items.length === 0 && emptyJournal}
-              {users.data?.items.map((item) => (
-                <div className={styles.row} key={item.id}>
-                  <span>{item.username}</span>
-                  <span
-                    className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}
-                  >
-                    {item.active ? ru.admin.active : ru.admin.blocked}
-                  </span>
-                  <span className={styles.actions}>
-                    <button
-                      className="button button--ghost button--small"
-                      type="button"
-                      onClick={() =>
-                        setConfirm({
-                          id: item.id,
-                          username: item.username,
-                          action: item.active ? 'block' : 'unblock',
-                        })
-                      }
-                    >
-                      {item.active ? ru.admin.block : ru.admin.unblock}
-                    </button>
-                    <button
-                      className="button button--ghost button--small"
-                      type="button"
-                      onClick={() =>
-                        setConfirm({ id: item.id, username: item.username, action: 'logout' })
-                      }
-                    >
-                      {ru.admin.logout}
-                    </button>
-                  </span>
-                </div>
-              ))}
-              <div className={styles.pager}>
-                <button
-                  className="button button--ghost button--small"
-                  type="button"
-                  disabled={page <= 1}
-                  onClick={() => {
-                    setPage((value) => value - 1);
-                    setConfirm(null);
-                  }}
-                >
-                  {ru.history.prev}
-                </button>
-                <span className="tnum">
-                  {page} / {users.data?.pages ?? page} · {users.data?.total ?? 0}
-                </span>
-                <button
-                  className="button button--ghost button--small"
-                  type="button"
-                  disabled={!users.data || page >= users.data.pages}
-                  onClick={() => {
-                    setPage((value) => value + 1);
-                    setConfirm(null);
-                  }}
-                >
-                  {ru.history.next}
-                </button>
-              </div>
-            </div>
-          ) : (
-            <div className={styles.table} id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit">
-              <div className={`${styles.headRow} ${styles.auditRow}`}>
-                <span>{ru.admin.date}</span>
-                <span>{ru.admin.actionLabel}</span>
-                <span>{ru.admin.details}</span>
-              </div>
-              {audit.isLoading && skeletonRows}
-              {audit.error && (
-                <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
-              )}
-              {audit.data?.length === 0 && emptyJournal}
-              {audit.data?.map((entry) => (
-                <div className={`${styles.row} ${styles.auditRow}`} key={entry.id}>
-                  <time className="admin-ledger-row__date tnum">
-                    {entry.createdAt.slice(0, 16).replace('T', ' ')}
-                  </time>
-                  <span>{AUDIT_ACTIONS[entry.action] ?? entry.action}</span>
-                  <span className="admin-ledger-row__details">
-                    {entry.actorId} → {entry.targetId ?? '—'}
-                    {entry.reason ? ` · ${ru.admin.reason}: ${entry.reason}` : ''}
-                  </span>
-                </div>
-              ))}
-            </div>
-          )}
+          <AdminUsersTab active={tab === 'users'} period={period} actions={actions} />
+          <AdminAuditTab active={tab === 'audit'} period={period} />
         </section>
 
-        <section className={styles.card}>
-          <h2 className="panel__title">{ru.admin.settings}</h2>
-          {settings.isLoading && (
-            <div className="skeleton-row" aria-hidden="true">
-              <span />
-              <span />
-              <span />
-            </div>
-          )}
-          {settings.error && (
-            <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
-          )}
-          {settings.data && (
-            <form className="form" onSubmit={saveSettings}>
-              {(
-                [
-                  'maxObservers',
-                  'roomTtlMinutes',
-                  'notificationRetentionDays',
-                  'mailDailyLimit',
-                ] as const
-              ).map((key) => (
-                <label className="field" key={key}>
-                  <span className="field__label">{ru.admin.settingKeys[key]}</span>
-                  <input className="field__input" type="number" {...register(key, { valueAsNumber: true })} />
-                </label>
-              ))}
-              <button className="button" type="submit" disabled={actions.settings.isPending}>
-                {ru.profile.save}
-              </button>
-            </form>
-          )}
-          {actions.settings.isSuccess && (
-            <p className="alert alert--success">{ru.profile.saved}</p>
-          )}
-          {actions.settings.error && (
-            <ZoneError message={ru.admin.settingsError} onRetry={() => void saveSettings()} />
-          )}
-        </section>
+        <AdminSettingsCard actions={actions} />
       </div>
     </div>
   );
```

### `apps/client/src/features/admin/ui/AdminSettingsCard.tsx` — новый файл

```diff
@@ -0,0 +1,72 @@
+import { useEffect } from 'react';
+import { useForm } from 'react-hook-form';
+
+import { useAdminActions, useSettings } from '@/features/admin/model/use-admin';
+import { ru } from '@/shared/i18n';
+
+import styles from './AdminPanel.module.css';
+import { ZoneError } from './AdminStates';
+
+type SettingsForm = {
+  maxObservers: number;
+  roomTtlMinutes: number;
+  notificationRetentionDays: number;
+  mailDailyLimit: number;
+};
+
+export function AdminSettingsCard({
+  actions,
+}: {
+  actions: ReturnType<typeof useAdminActions>;
+}) {
+  const settings = useSettings();
+  const { register, handleSubmit, reset } = useForm<SettingsForm>();
+
+  useEffect(() => {
+    if (settings.data) reset(settings.data);
+  }, [settings.data, reset]);
+
+  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));
+
+  return (
+    <section className={styles.card}>
+      <h2 className="panel__title">{ru.admin.settings}</h2>
+      {settings.isLoading && (
+        <div className="skeleton-row" aria-hidden="true">
+          <span />
+          <span />
+          <span />
+        </div>
+      )}
+      {settings.error && (
+        <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
+      )}
+      {settings.data && (
+        <form className="form" onSubmit={saveSettings}>
+          {(
+            [
+              'maxObservers',
+              'roomTtlMinutes',
+              'notificationRetentionDays',
+              'mailDailyLimit',
+            ] as const
+          ).map((key) => (
+            <label className="field" key={key}>
+              <span className="field__label">{ru.admin.settingKeys[key]}</span>
+              <input className="field__input" type="number" {...register(key, { valueAsNumber: true })} />
+            </label>
+          ))}
+          <button className="button" type="submit" disabled={actions.settings.isPending}>
+            {ru.profile.save}
+          </button>
+        </form>
+      )}
+      {actions.settings.isSuccess && (
+        <p className="alert alert--success">{ru.profile.saved}</p>
+      )}
+      {actions.settings.error && (
+        <ZoneError message={ru.admin.settingsError} onRetry={() => void saveSettings()} />
+      )}
+    </section>
+  );
+}
```

### `apps/client/src/features/admin/ui/AdminStates.tsx` — новый файл

```diff
@@ -0,0 +1,51 @@
+import { ru } from '@/shared/i18n';
+
+export function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
+  return (
+    <div className="admin-ledger-error" role="alert">
+      <span>{message}</span>
+      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
+        {ru.admin.retry}
+      </button>
+    </div>
+  );
+}
+
+export function SkeletonRows() {
+  return (
+    <>
+      {[0, 1, 2].map((row) => (
+        <div className="skeleton-row" aria-hidden="true" key={row}>
+          <span />
+          <span />
+          <span />
+        </div>
+      ))}
+    </>
+  );
+}
+
+export function EmptyJournal({
+  message,
+  canExtendPeriod,
+  onExtendPeriod,
+}: {
+  message: string;
+  canExtendPeriod: boolean;
+  onExtendPeriod: () => void;
+}) {
+  return (
+    <div className="admin-ledger-empty">
+      <p>{message}</p>
+      {canExtendPeriod && (
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          onClick={onExtendPeriod}
+        >
+          {ru.admin.periodDays(30)}
+        </button>
+      )}
+    </div>
+  );
+}
```

### `apps/client/src/features/admin/ui/AdminUsersTab.tsx` — новый файл

```diff
@@ -0,0 +1,278 @@
+import type { Dispatch, SetStateAction } from 'react';
+import { useState } from 'react';
+
+import { useAdminActions, useAdminUsers } from '@/features/admin/model/use-admin';
+import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
+import { ru } from '@/shared/i18n';
+
+import styles from './AdminPanel.module.css';
+import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
+
+type PendingAction = 'block' | 'unblock' | 'logout';
+type Pending = { id: string; username: string; action: PendingAction };
+type Actions = ReturnType<typeof useAdminActions>;
+type UsersQuery = ReturnType<typeof useAdminUsers>;
+
+const AUDIT_ACTIONS: Record<string, string> = {
+  block: ru.admin.block,
+  unblock: ru.admin.unblock,
+  logout: ru.admin.logout,
+};
+
+function ConfirmBanner({
+  confirm,
+  reason,
+  setReason,
+  needsReason,
+  pending,
+  error,
+  onRun,
+  onCancel,
+}: {
+  confirm: Pending;
+  reason: string;
+  setReason: (value: string) => void;
+  needsReason: boolean;
+  pending: boolean;
+  error: boolean;
+  onRun: () => void;
+  onCancel: () => void;
+}) {
+  return (
+    <div className={styles.confirmBanner}>
+      <span className={styles.confirmLabel}>
+        {error ? (
+          <span>
+            {ru.admin.actionError}{' '}
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              disabled={pending}
+              onClick={onRun}
+            >
+              {ru.admin.retry}
+            </button>
+          </span>
+        ) : (
+          `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
+        )}
+      </span>
+      {needsReason && (
+        <input
+          className={`field__input ${styles.confirmInput}`}
+          aria-label={ru.admin.reason}
+          placeholder={ru.admin.reason}
+          value={reason}
+          onChange={(event) => setReason(event.target.value)}
+          maxLength={500}
+        />
+      )}
+      <button
+        className="button button--danger button--small"
+        type="button"
+        disabled={pending || (needsReason && !reason.trim())}
+        onClick={onRun}
+      >
+        {ru.game.confirm}
+      </button>
+      <button
+        className="button button--ghost button--small"
+        type="button"
+        disabled={pending}
+        onClick={onCancel}
+      >
+        {ru.friends.cancel}
+      </button>
+    </div>
+  );
+}
+
+function UsersTable({
+  users,
+  page,
+  setPage,
+  onConfirm,
+  onClearConfirm,
+  periodName,
+  canExtendPeriod,
+  onExtendPeriod,
+}: {
+  users: UsersQuery;
+  page: number;
+  setPage: Dispatch<SetStateAction<number>>;
+  onConfirm: (pending: Pending) => void;
+  onClearConfirm: () => void;
+  periodName: string;
+  canExtendPeriod: boolean;
+  onExtendPeriod: () => void;
+}) {
+  return (
+    <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
+      <div className={styles.headRow}>
+        <span>{ru.admin.player}</span>
+        <span>{ru.admin.status}</span>
+        <span>{ru.admin.actionLabel}</span>
+      </div>
+      {users.isLoading && <SkeletonRows />}
+      {users.error && (
+        <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
+      )}
+      {users.data?.items.length === 0 && (
+        <EmptyJournal
+          message={ru.admin.emptyFor(periodName)}
+          canExtendPeriod={canExtendPeriod}
+          onExtendPeriod={onExtendPeriod}
+        />
+      )}
+      {users.data?.items.map((item) => (
+        <div className={styles.row} key={item.id}>
+          <span>{item.username}</span>
+          <span className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}>
+            {item.active ? ru.admin.active : ru.admin.blocked}
+          </span>
+          <span className={styles.actions}>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              onClick={() =>
+                onConfirm({
+                  id: item.id,
+                  username: item.username,
+                  action: item.active ? 'block' : 'unblock',
+                })
+              }
+            >
+              {item.active ? ru.admin.block : ru.admin.unblock}
+            </button>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              onClick={() => onConfirm({ id: item.id, username: item.username, action: 'logout' })}
+            >
+              {ru.admin.logout}
+            </button>
+          </span>
+        </div>
+      ))}
+      <div className={styles.pager}>
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          disabled={page <= 1}
+          onClick={() => {
+            setPage((value) => value - 1);
+            onClearConfirm();
+          }}
+        >
+          {ru.history.prev}
+        </button>
+        <span className="tnum">
+          {page} / {users.data?.pages ?? page} · {users.data?.total ?? 0}
+        </span>
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          disabled={!users.data || page >= users.data.pages}
+          onClick={() => {
+            setPage((value) => value + 1);
+            onClearConfirm();
+          }}
+        >
+          {ru.history.next}
+        </button>
+      </div>
+    </div>
+  );
+}
+
+export function AdminUsersTab({
+  active,
+  period,
+  actions,
+}: {
+  active: boolean;
+  period: AdminPeriodState;
+  actions: Actions;
+}) {
+  const [reason, setReason] = useState('');
+  const [page, setPage] = useState(1);
+  const [query, setQuery] = useState('');
+  const [blockedFilter, setBlockedFilter] = useState<'all' | 'active' | 'blocked'>('all');
+  const [confirm, setConfirm] = useState<Pending | null>(null);
+
+  const users = useAdminUsers({
+    page,
+    query: query.trim() || undefined,
+    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
+  });
+
+  const needsReason = confirm?.action === 'block' || confirm?.action === 'unblock';
+  const actionPending =
+    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
+  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;
+
+  const runAction = (target: Pending) => {
+    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
+    const done = { onSuccess: () => setConfirm(null) };
+    if (target.action === 'block') actions.block.mutate(input, done);
+    else if (target.action === 'unblock') actions.unblock.mutate(input, done);
+    else actions.logout.mutate(input, done);
+  };
+
+  return (
+    <>
+      {active && (
+        <div className={styles.filters}>
+          <input
+            className="field__input"
+            type="search"
+            aria-label={ru.admin.player}
+            placeholder={ru.admin.player}
+            value={query}
+            onChange={(event) => {
+              setQuery(event.target.value);
+              setPage(1);
+            }}
+          />
+          <select
+            className="field__input"
+            aria-label={ru.admin.status}
+            value={blockedFilter}
+            onChange={(event) => {
+              setBlockedFilter(event.target.value as 'all' | 'active' | 'blocked');
+              setPage(1);
+            }}
+          >
+            <option value="all">{ru.admin.status}: —</option>
+            <option value="active">{ru.admin.active}</option>
+            <option value="blocked">{ru.admin.blocked}</option>
+          </select>
+        </div>
+      )}
+      {confirm && (
+        <ConfirmBanner
+          confirm={confirm}
+          reason={reason}
+          setReason={setReason}
+          needsReason={needsReason}
+          pending={actionPending}
+          error={Boolean(actionError)}
+          onRun={() => runAction(confirm)}
+          onCancel={() => setConfirm(null)}
+        />
+      )}
+      {active && (
+        <UsersTable
+          users={users}
+          page={page}
+          setPage={setPage}
+          onConfirm={setConfirm}
+          onClearConfirm={() => setConfirm(null)}
+          periodName={period.periodName}
+          canExtendPeriod={period.period !== '30'}
+          onExtendPeriod={() => period.setPeriod('30')}
+        />
+      )}
+    </>
+  );
+}
```

### `apps/client/src/features/friends/ui/ClubList.tsx` — изменён

```diff
@@ -1,108 +0,0 @@
-import type { FriendSummaryDto } from '@chess/shared';
-import { useState } from 'react';
-
-import { useFriendActions, useFriendGames } from '@/features/friends/model/use-friends';
-import { ru } from '@/shared/i18n';
-
-type Props = {
-  friends: FriendSummaryDto[];
-  onInvite: (target: { id: string; username: string }) => void;
-  onFind: () => void;
-};
-
-export function ClubList({ friends, onInvite, onFind }: Props) {
-  const [expanded, setExpanded] = useState<string | null>(null);
-  const games = useFriendGames(expanded);
-  const actions = useFriendActions();
-
-  return (
-    <section className="club-section" id="club-club" aria-label={ru.friends.clubList}>
-      <h2 className="panel__title">{ru.friends.clubList}</h2>
-      {friends.length === 0 && (
-        <div className="club-empty club-empty--inline">
-          <p className="club-empty__text">{ru.friends.emptyHint}</p>
-          <button className="button button--ghost button--small" type="button" onClick={onFind}>
-            {ru.friends.findPlayer}
-          </button>
-        </div>
-      )}
-      <div className="club-register">
-        {friends.map((friend) => {
-          const presence = friend.inGame ? 'game' : friend.online ? 'on' : 'off';
-          const presenceLabel = friend.inGame
-            ? ru.friends.inGame
-            : friend.online
-              ? ru.friends.online
-              : ru.friends.offline;
-          const isOpen = expanded === friend.id;
-
-          return (
-            <div className="friend-entry" key={friend.id}>
-              <div className="friend-entry__row">
-                <button
-                  className="friend-entry__name"
-                  type="button"
-                  aria-expanded={isOpen}
-                  aria-controls={`games-${friend.id}`}
-                  onClick={() => setExpanded(isOpen ? null : friend.id)}
-                >
-                  {friend.username}
-                </button>
-                <span className={`friend-entry__presence friend-entry__presence--${presence}`}>
-                  <span className="friend-entry__dot" aria-hidden="true" />
-                  {presenceLabel}
-                </span>
-                <div className="friend-entry__actions">
-                  <button
-                    className="button button--ghost button--small"
-                    type="button"
-                    onClick={() => actions.remove.mutate(friend.id)}
-                  >
-                    {ru.friends.remove}
-                  </button>
-                  <button
-                    className="button button--ghost button--small"
-                    type="button"
-                    onClick={() => actions.block.mutate(friend.id)}
-                  >
-                    {ru.friends.block}
-                  </button>
-                </div>
-              </div>
-              {isOpen && (
-                <div className="friend-entry__detail" id={`games-${friend.id}`}>
-                  <div className="friend-entry__detail-head">
-                    <button
-                      className="button button--small"
-                      type="button"
-                      onClick={() => onInvite(friend)}
-                    >
-                      {ru.friends.invite}
-                    </button>
-                    <span className="friend-entry__detail-label">{ru.friends.friendGames}</span>
-                  </div>
-                  {games.isLoading && <p className="page-loader">{ru.common.loading}</p>}
-                  {games.error && (
-                    <p className="alert alert--error" role="alert">
-                      {ru.common.unknownError}
-                    </p>
-                  )}
-                  {games.data?.length === 0 && <p className="room-hint">{ru.friends.noGames}</p>}
-                  {games.data?.map((game) => (
-                    <div className="friend-entry-game" key={game.id}>
-                      <span className="friend-entry-game__date tnum">
-                        {game.startedAt?.slice(0, 10)}
-                      </span>
-                      <span>{ru.history[game.result]}</span>
-                      <span className="friend-entry-game__meta">{game.category ?? '—'}</span>
-                    </div>
-                  ))}
-                </div>
-              )}
-            </div>
-          );
-        })}
-      </div>
-    </section>
-  );
-}
```

### `apps/client/src/features/friends/ui/FriendRequestsList.tsx` — новый файл

```diff
@@ -0,0 +1,162 @@
+import type { FriendInvitationDto, FriendRequestDto } from '@chess/shared';
+import { useNavigate } from 'react-router-dom';
+
+import { useFriendActions, useInvitationActions } from '@/features/friends/model/use-friends';
+import { ru } from '@/shared/i18n';
+
+export type DoorEntry =
+  | { kind: 'request'; due: string; request: FriendRequestDto }
+  | { kind: 'invitation'; due: string; invitation: FriendInvitationDto };
+
+type Props =
+  | { variant: 'door'; entries: DoorEntry[] }
+  | { variant: 'awaiting'; requests: FriendRequestDto[]; invitations: FriendInvitationDto[] };
+
+export function FriendRequestsList(props: Props) {
+  if (props.variant === 'door') return <IncomingList entries={props.entries} />;
+  return <OutgoingList requests={props.requests} invitations={props.invitations} />;
+}
+
+function IncomingList({ entries }: { entries: DoorEntry[] }) {
+  const navigate = useNavigate();
+  const requestActions = useFriendActions();
+  const inviteActions = useInvitationActions();
+
+  return (
+    <section className="club-section" id="club-door" aria-label={ru.friends.atDoor}>
+      <h2 className="panel__title">{ru.friends.atDoor}</h2>
+      {entries.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
+      <div className="club-notes">
+        {entries.map((entry) =>
+          entry.kind === 'request' ? (
+            <article className="notice notice--held club-note" key={`request-${entry.request.id}`}>
+              <div className="club-note__head">
+                <span className="club-note__name">
+                  {entry.request.requesterName ?? entry.request.requesterId}
+                </span>
+                <span className="club-note__kind">{ru.friends.requestLabel}</span>
+                <span className="club-note__when tnum">{entry.request.createdAt.slice(0, 10)}</span>
+              </div>
+              <div className="club-note__actions">
+                <button
+                  className="button button--small"
+                  type="button"
+                  onClick={() =>
+                    requestActions.answer.mutate({ id: entry.request.id, action: 'accept' })
+                  }
+                >
+                  {ru.friends.accept}
+                </button>
+                <button
+                  className="button button--ghost button--small"
+                  type="button"
+                  onClick={() =>
+                    requestActions.answer.mutate({ id: entry.request.id, action: 'decline' })
+                  }
+                >
+                  {ru.friends.decline}
+                </button>
+              </div>
+            </article>
+          ) : (
+            <article
+              className="notice notice--held club-note"
+              key={`invitation-${entry.invitation.id}`}
+            >
+              <div className="club-note__head">
+                <span className="club-note__name">
+                  {entry.invitation.inviterName ?? entry.invitation.inviterId}
+                </span>
+                <span className="club-note__kind">{ru.friends.invitationLabel}</span>
+                <span className="club-note__when tnum">
+                  {ru.room.minutes} {entry.invitation.timeControlMinutes ?? '—'} · {ru.room.increment}{' '}
+                  {entry.invitation.timeControlIncrementSeconds ?? '—'}
+                </span>
+              </div>
+              <div className="club-note__actions">
+                <button
+                  className="button button--small"
+                  type="button"
+                  onClick={() =>
+                    inviteActions.answer.mutate(
+                      { id: entry.invitation.id, action: 'accept' },
+                      {
+                        onSuccess: (accepted) => {
+                          if (accepted.roomId) navigate(`/room/${accepted.roomId}`);
+                        },
+                      },
+                    )
+                  }
+                >
+                  {ru.friends.acceptInviteAndEnter}
+                </button>
+                <button
+                  className="button button--ghost button--small"
+                  type="button"
+                  onClick={() =>
+                    inviteActions.answer.mutate({ id: entry.invitation.id, action: 'decline' })
+                  }
+                >
+                  {ru.friends.decline}
+                </button>
+              </div>
+            </article>
+          ),
+        )}
+      </div>
+    </section>
+  );
+}
+
+function OutgoingList({
+  requests,
+  invitations,
+}: {
+  requests: FriendRequestDto[];
+  invitations: FriendInvitationDto[];
+}) {
+  const requestActions = useFriendActions();
+  const inviteActions = useInvitationActions();
+
+  const rows = [
+    ...requests.map((request) => ({
+      id: `request-${request.id}`,
+      name: request.addresseeName ?? request.addresseeId,
+      kind: ru.friends.requestLabel,
+      when: request.createdAt.slice(0, 10),
+      cancelLabel: ru.friends.cancel,
+      cancel: () => requestActions.answer.mutate({ id: request.id, action: 'cancel' }),
+    })),
+    ...invitations.map((invite) => ({
+      id: `invitation-${invite.id}`,
+      name: invite.inviteeName ?? invite.inviteeId,
+      kind: ru.friends.invitationLabel,
+      when: `${ru.room.minutes} ${invite.timeControlMinutes ?? '—'} · ${ru.room.increment} ${invite.timeControlIncrementSeconds ?? '—'} · ${invite.expiresAt.slice(0, 16).replace('T', ' ')}`,
+      cancelLabel: ru.friends.cancelInvite,
+      cancel: () => inviteActions.answer.mutate({ id: invite.id, action: 'cancel' }),
+    })),
+  ];
+
+  return (
+    <section className="club-section" id="club-awaiting" aria-label={ru.friends.awaiting}>
+      <h2 className="panel__title">{ru.friends.awaiting}</h2>
+      {rows.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
+      <div className="club-register">
+        {rows.map((row) => (
+          <div className="friend-entry friend-entry--plain" key={row.id}>
+            <div className="friend-entry__row">
+              <span className="friend-entry__name-text">{row.name}</span>
+              <span className="friend-entry__kind">{row.kind}</span>
+              <span className="friend-entry__when tnum">{row.when}</span>
+              <div className="friend-entry__actions">
+                <button className="button button--ghost button--small" type="button" onClick={row.cancel}>
+                  {row.cancelLabel}
+                </button>
+              </div>
+            </div>
+          </div>
+        ))}
+      </div>
+    </section>
+  );
+}
```

### `apps/client/src/features/friends/ui/FriendSearch.tsx` — новый файл

```diff
@@ -0,0 +1,77 @@
+import { useState } from 'react';
+
+import { useSession } from '@/entities/user';
+import { useFriendActions, useFriendSearch } from '@/features/friends/model/use-friends';
+import { ru } from '@/shared/i18n';
+
+type Props = {
+  onClose: () => void;
+  onInvite: (target: { id: string; username: string }) => void;
+};
+
+export function FriendSearch({ onClose, onInvite }: Props) {
+  const [query, setQuery] = useState('');
+  const { data: user } = useSession();
+  const search = useFriendSearch(query);
+  const actions = useFriendActions();
+  const started = query.length >= 2;
+
+  return (
+    <section className="panel club-search" aria-label={ru.friends.search}>
+      <div className="club-search__head">
+        <h2 className="panel__title">{ru.friends.findPlayer}</h2>
+        <button className="button button--ghost button--small" type="button" onClick={onClose}>
+          {ru.common.dismiss}
+        </button>
+      </div>
+      <label className="field">
+        <span className="field__label">{ru.friends.search}</span>
+        <input
+          autoFocus
+          className="field__input"
+          value={query}
+          onChange={(event) => setQuery(event.target.value)}
+        />
+      </label>
+      {!started && <p className="room-hint">{ru.friends.searchHint}</p>}
+      {started && search.isLoading && <p className="page-loader">{ru.common.loading}</p>}
+      {started && search.error && (
+        <p className="alert alert--error" role="alert">
+          {ru.common.unknownError}
+        </p>
+      )}
+      {started && search.data?.items.length === 0 && <p className="room-hint">{ru.friends.empty}</p>}
+      <div className="club-register">
+        {search.data?.items.map((item) => (
+          <div className="friend-entry friend-entry--plain" key={item.id}>
+            <div className="friend-entry__row">
+              <span className="friend-entry__name-text">{item.username}</span>
+              <span className="friend-entry__presence">
+                <span className="friend-entry__dot" aria-hidden="true" />
+                {item.online ? ru.friends.online : ru.friends.offline}
+              </span>
+              <div className="friend-entry__actions">
+                <button
+                  className="button button--small"
+                  type="button"
+                  disabled={item.id === user?.id}
+                  onClick={() => actions.send.mutate(item.id)}
+                >
+                  {ru.friends.add}
+                </button>
+                <button
+                  className="button button--ghost button--small"
+                  type="button"
+                  disabled={item.id === user?.id}
+                  onClick={() => onInvite(item)}
+                >
+                  {ru.friends.invite}
+                </button>
+              </div>
+            </div>
+          </div>
+        ))}
+      </div>
+    </section>
+  );
+}
```

### `apps/client/src/features/friends/ui/FriendsList.tsx` — новый файл

```diff
@@ -0,0 +1,108 @@
+import type { FriendSummaryDto } from '@chess/shared';
+import { useState } from 'react';
+
+import { useFriendActions, useFriendGames } from '@/features/friends/model/use-friends';
+import { ru } from '@/shared/i18n';
+
+type Props = {
+  friends: FriendSummaryDto[];
+  onInvite: (target: { id: string; username: string }) => void;
+  onFind: () => void;
+};
+
+export function FriendsList({ friends, onInvite, onFind }: Props) {
+  const [expanded, setExpanded] = useState<string | null>(null);
+  const games = useFriendGames(expanded);
+  const actions = useFriendActions();
+
+  return (
+    <section className="club-section" id="club-club" aria-label={ru.friends.clubList}>
+      <h2 className="panel__title">{ru.friends.clubList}</h2>
+      {friends.length === 0 && (
+        <div className="club-empty club-empty--inline">
+          <p className="club-empty__text">{ru.friends.emptyHint}</p>
+          <button className="button button--ghost button--small" type="button" onClick={onFind}>
+            {ru.friends.findPlayer}
+          </button>
+        </div>
+      )}
+      <div className="club-register">
+        {friends.map((friend) => {
+          const presence = friend.inGame ? 'game' : friend.online ? 'on' : 'off';
+          const presenceLabel = friend.inGame
+            ? ru.friends.inGame
+            : friend.online
+              ? ru.friends.online
+              : ru.friends.offline;
+          const isOpen = expanded === friend.id;
+
+          return (
+            <div className="friend-entry" key={friend.id}>
+              <div className="friend-entry__row">
+                <button
+                  className="friend-entry__name"
+                  type="button"
+                  aria-expanded={isOpen}
+                  aria-controls={`games-${friend.id}`}
+                  onClick={() => setExpanded(isOpen ? null : friend.id)}
+                >
+                  {friend.username}
+                </button>
+                <span className={`friend-entry__presence friend-entry__presence--${presence}`}>
+                  <span className="friend-entry__dot" aria-hidden="true" />
+                  {presenceLabel}
+                </span>
+                <div className="friend-entry__actions">
+                  <button
+                    className="button button--ghost button--small"
+                    type="button"
+                    onClick={() => actions.remove.mutate(friend.id)}
+                  >
+                    {ru.friends.remove}
+                  </button>
+                  <button
+                    className="button button--ghost button--small"
+                    type="button"
+                    onClick={() => actions.block.mutate(friend.id)}
+                  >
+                    {ru.friends.block}
+                  </button>
+                </div>
+              </div>
+              {isOpen && (
+                <div className="friend-entry__detail" id={`games-${friend.id}`}>
+                  <div className="friend-entry__detail-head">
+                    <button
+                      className="button button--small"
+                      type="button"
+                      onClick={() => onInvite(friend)}
+                    >
+                      {ru.friends.invite}
+                    </button>
+                    <span className="friend-entry__detail-label">{ru.friends.friendGames}</span>
+                  </div>
+                  {games.isLoading && <p className="page-loader">{ru.common.loading}</p>}
+                  {games.error && (
+                    <p className="alert alert--error" role="alert">
+                      {ru.common.unknownError}
+                    </p>
+                  )}
+                  {games.data?.length === 0 && <p className="room-hint">{ru.friends.noGames}</p>}
+                  {games.data?.map((game) => (
+                    <div className="friend-entry-game" key={game.id}>
+                      <span className="friend-entry-game__date tnum">
+                        {game.startedAt?.slice(0, 10)}
+                      </span>
+                      <span>{ru.history[game.result]}</span>
+                      <span className="friend-entry-game__meta">{game.category ?? '—'}</span>
+                    </div>
+                  ))}
+                </div>
+              )}
+            </div>
+          );
+        })}
+      </div>
+    </section>
+  );
+}
```

### `apps/client/src/features/friends/ui/FriendsPanel.tsx` — изменён

```diff
@@ -1,27 +1,20 @@
-import type { FriendInvitationDto, FriendRequestDto } from '@chess/shared';
 import { useState } from 'react';
-import { useNavigate } from 'react-router-dom';
 
 import {
-  useFriendActions,
   useFriends,
-  useInvitationActions,
   useInvitations,
   useRequests,
 } from '@/features/friends/model/use-friends';
 import { ru } from '@/shared/i18n';
 
-import { ClubList } from './ClubList';
+import { type DoorEntry, FriendRequestsList } from './FriendRequestsList';
+import { FriendSearch } from './FriendSearch';
+import { FriendsList } from './FriendsList';
 import { InviteForm } from './InviteForm';
-import { SearchPanel } from './SearchPanel';
 
 type Section = 'door' | 'club' | 'awaiting' | 'closed';
 type InviteTarget = { id: string; username: string };
 
-type DoorEntry =
-  | { kind: 'request'; due: string; request: FriendRequestDto }
-  | { kind: 'invitation'; due: string; invitation: FriendInvitationDto };
-
 export function FriendsPanel() {
   const [section, setSection] = useState<Section>('door');
   const [inviteTarget, setInviteTarget] = useState<InviteTarget | null>(null);
@@ -107,16 +100,17 @@ export function FriendsPanel() {
         </div>
       ) : (
         <>
-          {section === 'door' && <DoorSection entries={doorEntries} />}
+          {section === 'door' && <FriendRequestsList variant="door" entries={doorEntries} />}
           {section === 'club' && (
-            <ClubList
+            <FriendsList
               friends={friends.data?.items ?? []}
               onInvite={setInviteTarget}
               onFind={() => setSearchOpen(true)}
             />
           )}
           {section === 'awaiting' && (
-            <AwaitingSection
+            <FriendRequestsList
+              variant="awaiting"
               requests={outgoing.data ?? []}
               invitations={outgoingInvites.data ?? []}
             />
@@ -131,7 +125,7 @@ export function FriendsPanel() {
       )}
 
       {searchOpen && (
-        <SearchPanel onClose={() => setSearchOpen(false)} onInvite={setInviteTarget} />
+        <FriendSearch onClose={() => setSearchOpen(false)} onInvite={setInviteTarget} />
       )}
       {inviteTarget && (
         <InviteForm
@@ -144,147 +138,3 @@ export function FriendsPanel() {
     </div>
   );
 }
-
-function DoorSection({ entries }: { entries: DoorEntry[] }) {
-  const navigate = useNavigate();
-  const requestActions = useFriendActions();
-  const inviteActions = useInvitationActions();
-
-  return (
-    <section className="club-section" id="club-door" aria-label={ru.friends.atDoor}>
-      <h2 className="panel__title">{ru.friends.atDoor}</h2>
-      {entries.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
-      <div className="club-notes">
-        {entries.map((entry) =>
-          entry.kind === 'request' ? (
-            <article className="notice notice--held club-note" key={`request-${entry.request.id}`}>
-              <div className="club-note__head">
-                <span className="club-note__name">
-                  {entry.request.requesterName ?? entry.request.requesterId}
-                </span>
-                <span className="club-note__kind">{ru.friends.requestLabel}</span>
-                <span className="club-note__when tnum">{entry.request.createdAt.slice(0, 10)}</span>
-              </div>
-              <div className="club-note__actions">
-                <button
-                  className="button button--small"
-                  type="button"
-                  onClick={() =>
-                    requestActions.answer.mutate({ id: entry.request.id, action: 'accept' })
-                  }
-                >
-                  {ru.friends.accept}
-                </button>
-                <button
-                  className="button button--ghost button--small"
-                  type="button"
-                  onClick={() =>
-                    requestActions.answer.mutate({ id: entry.request.id, action: 'decline' })
-                  }
-                >
-                  {ru.friends.decline}
-                </button>
-              </div>
-            </article>
-          ) : (
-            <article
-              className="notice notice--held club-note"
-              key={`invitation-${entry.invitation.id}`}
-            >
-              <div className="club-note__head">
-                <span className="club-note__name">
-                  {entry.invitation.inviterName ?? entry.invitation.inviterId}
-                </span>
-                <span className="club-note__kind">{ru.friends.invitationLabel}</span>
-                <span className="club-note__when tnum">
-                  {ru.room.minutes} {entry.invitation.timeControlMinutes ?? '—'} · {ru.room.increment}{' '}
-                  {entry.invitation.timeControlIncrementSeconds ?? '—'}
-                </span>
-              </div>
-              <div className="club-note__actions">
-                <button
-                  className="button button--small"
-                  type="button"
-                  onClick={() =>
-                    inviteActions.answer.mutate(
-                      { id: entry.invitation.id, action: 'accept' },
-                      {
-                        onSuccess: (accepted) => {
-                          if (accepted.roomId) navigate(`/room/${accepted.roomId}`);
-                        },
-                      },
-                    )
-                  }
-                >
-                  {ru.friends.acceptInviteAndEnter}
-                </button>
-                <button
-                  className="button button--ghost button--small"
-                  type="button"
-                  onClick={() =>
-                    inviteActions.answer.mutate({ id: entry.invitation.id, action: 'decline' })
-                  }
-                >
-                  {ru.friends.decline}
-                </button>
-              </div>
-            </article>
-          ),
-        )}
-      </div>
-    </section>
-  );
-}
-
-function AwaitingSection({
-  requests,
-  invitations,
-}: {
-  requests: FriendRequestDto[];
-  invitations: FriendInvitationDto[];
-}) {
-  const requestActions = useFriendActions();
-  const inviteActions = useInvitationActions();
-
-  const rows = [
-    ...requests.map((request) => ({
-      id: `request-${request.id}`,
-      name: request.addresseeName ?? request.addresseeId,
-      kind: ru.friends.requestLabel,
-      when: request.createdAt.slice(0, 10),
-      cancelLabel: ru.friends.cancel,
-      cancel: () => requestActions.answer.mutate({ id: request.id, action: 'cancel' }),
-    })),
-    ...invitations.map((invite) => ({
-      id: `invitation-${invite.id}`,
-      name: invite.inviteeName ?? invite.inviteeId,
-      kind: ru.friends.invitationLabel,
-      when: `${ru.room.minutes} ${invite.timeControlMinutes ?? '—'} · ${ru.room.increment} ${invite.timeControlIncrementSeconds ?? '—'} · ${invite.expiresAt.slice(0, 16).replace('T', ' ')}`,
-      cancelLabel: ru.friends.cancelInvite,
-      cancel: () => inviteActions.answer.mutate({ id: invite.id, action: 'cancel' }),
-    })),
-  ];
-
-  return (
-    <section className="club-section" id="club-awaiting" aria-label={ru.friends.awaiting}>
-      <h2 className="panel__title">{ru.friends.awaiting}</h2>
-      {rows.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
-      <div className="club-register">
-        {rows.map((row) => (
-          <div className="friend-entry friend-entry--plain" key={row.id}>
-            <div className="friend-entry__row">
-              <span className="friend-entry__name-text">{row.name}</span>
-              <span className="friend-entry__kind">{row.kind}</span>
-              <span className="friend-entry__when tnum">{row.when}</span>
-              <div className="friend-entry__actions">
-                <button className="button button--ghost button--small" type="button" onClick={row.cancel}>
-                  {row.cancelLabel}
-                </button>
-              </div>
-            </div>
-          </div>
-        ))}
-      </div>
-    </section>
-  );
-}
```

### `apps/client/src/features/friends/ui/SearchPanel.tsx` — изменён

```diff
@@ -1,77 +0,0 @@
-import { useState } from 'react';
-
-import { useSession } from '@/entities/user';
-import { useFriendActions, useFriendSearch } from '@/features/friends/model/use-friends';
-import { ru } from '@/shared/i18n';
-
-type Props = {
-  onClose: () => void;
-  onInvite: (target: { id: string; username: string }) => void;
-};
-
-export function SearchPanel({ onClose, onInvite }: Props) {
-  const [query, setQuery] = useState('');
-  const { data: user } = useSession();
-  const search = useFriendSearch(query);
-  const actions = useFriendActions();
-  const started = query.length >= 2;
-
-  return (
-    <section className="panel club-search" aria-label={ru.friends.search}>
-      <div className="club-search__head">
-        <h2 className="panel__title">{ru.friends.findPlayer}</h2>
-        <button className="button button--ghost button--small" type="button" onClick={onClose}>
-          {ru.common.dismiss}
-        </button>
-      </div>
-      <label className="field">
-        <span className="field__label">{ru.friends.search}</span>
-        <input
-          autoFocus
-          className="field__input"
-          value={query}
-          onChange={(event) => setQuery(event.target.value)}
-        />
-      </label>
-      {!started && <p className="room-hint">{ru.friends.searchHint}</p>}
-      {started && search.isLoading && <p className="page-loader">{ru.common.loading}</p>}
-      {started && search.error && (
-        <p className="alert alert--error" role="alert">
-          {ru.common.unknownError}
-        </p>
-      )}
-      {started && search.data?.items.length === 0 && <p className="room-hint">{ru.friends.empty}</p>}
-      <div className="club-register">
-        {search.data?.items.map((item) => (
-          <div className="friend-entry friend-entry--plain" key={item.id}>
-            <div className="friend-entry__row">
-              <span className="friend-entry__name-text">{item.username}</span>
-              <span className="friend-entry__presence">
-                <span className="friend-entry__dot" aria-hidden="true" />
-                {item.online ? ru.friends.online : ru.friends.offline}
-              </span>
-              <div className="friend-entry__actions">
-                <button
-                  className="button button--small"
-                  type="button"
-                  disabled={item.id === user?.id}
-                  onClick={() => actions.send.mutate(item.id)}
-                >
-                  {ru.friends.add}
-                </button>
-                <button
-                  className="button button--ghost button--small"
-                  type="button"
-                  disabled={item.id === user?.id}
-                  onClick={() => onInvite(item)}
-                >
-                  {ru.friends.invite}
-                </button>
-              </div>
-            </div>
-          </div>
-        ))}
-      </div>
-    </section>
-  );
-}
```

### `apps/client/src/features/game/model/use-game-board.ts` — новый файл

```diff
@@ -0,0 +1,158 @@
+import type { Color, GameStateDto, Square } from '@chess/shared';
+import { WS_EVENTS } from '@chess/shared';
+import { useCallback, useEffect, useMemo, useState } from 'react';
+
+import {
+  isLegalMove,
+  legalTargets,
+  pieceAt,
+  type Premove,
+  premoveTargets,
+  type PromotionPiece,
+} from '@/entities/game';
+import { unlockSound } from '@/shared/lib/sound';
+
+import { usePremove } from './use-premove';
+
+export type Promotion = { from: Square; to: Square; planned: boolean };
+
+interface UseGameBoardOptions {
+  state: GameStateDto;
+  myColor: Color | null;
+  connected: boolean;
+  send: (event: string, payload: unknown) => void;
+  getRttMs: () => number;
+}
+
+export function useGameBoard({
+  state,
+  myColor,
+  connected,
+  send,
+  getRttMs,
+}: UseGameBoardOptions) {
+  const [selected, setSelected] = useState<Square | null>(null);
+  const [promotion, setPromotion] = useState<Promotion | null>(null);
+  const [illegal, setIllegal] = useState<Square | null>(null);
+
+  useEffect(() => {
+    if (!illegal) return;
+    const timer = window.setTimeout(() => setIllegal(null), 700);
+    return () => window.clearTimeout(timer);
+  }, [illegal]);
+
+  useEffect(() => {
+    setSelected(null);
+    setPromotion(null);
+    setIllegal(null);
+  }, [state.fen]);
+
+  const sendMove = useCallback(
+    (from: Square, to: Square, piece?: PromotionPiece) => {
+      send(WS_EVENTS.GAME.MOVE, {
+        gameId: state.id,
+        move: { from, to, ...(piece ? { promotion: piece } : {}) },
+        messageId: crypto.randomUUID(),
+        halfmove: state.moves.length + 1,
+        fenBefore: state.fen,
+        rttMs: getRttMs(),
+      });
+    },
+    [state, send, getRttMs],
+  );
+
+  const sendPlanned = useCallback(
+    (move: Premove) => sendMove(move.from, move.to, move.promotion),
+    [sendMove],
+  );
+  const { planned, plan, clear, canPlan } = usePremove({
+    state,
+    myColor,
+    connected,
+    onReady: sendPlanned,
+  });
+
+  const canMove = state.status === 'in_progress' && myColor === state.turn && connected;
+  const planning = state.status === 'in_progress' && myColor !== null && state.turn !== myColor;
+
+  const targets = useMemo(() => {
+    if (!selected) return [];
+    if (canMove) return legalTargets(state.fen, selected);
+    return myColor ? premoveTargets(state.fen, myColor, selected) : [];
+  }, [state.fen, selected, canMove, myColor]);
+
+  const onSquareClick = (square: Square) => {
+    if (myColor) unlockSound();
+    if (!canMove && !planning) {
+      setSelected(null);
+      setPromotion(null);
+      return;
+    }
+    if (selected && targets.includes(square)) {
+      const piece = pieceAt(state.fen, selected);
+      if (piece?.type === 'p' && (square[1] === '8' || square[1] === '1')) {
+        setSelected(null);
+        setPromotion({ from: selected, to: square, planned: !canMove });
+        return;
+      }
+      setPromotion(null);
+      if (canMove) sendMove(selected, square);
+      else plan({ from: selected, to: square });
+      setSelected(null);
+      return;
+    }
+    if (selected) {
+      const target = pieceAt(state.fen, square);
+      if (target?.color !== myColor) {
+        setIllegal(square);
+        return;
+      }
+    }
+    setPromotion(null);
+    const piece = pieceAt(state.fen, square);
+    setSelected(piece?.color === myColor ? square : null);
+  };
+
+  const onDrop = (from: Square, to: Square) => {
+    if (myColor) unlockSound();
+    setPromotion(null);
+    if (!canMove && !planning) return;
+    const piece = pieceAt(state.fen, from);
+    if (piece?.color !== myColor) return;
+    setSelected(null);
+    const legal = canMove ? isLegalMove(state.fen, from, to) : canPlan(from, to);
+    if (!legal) {
+      setIllegal(to);
+      return;
+    }
+    if (piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
+      setPromotion({ from, to, planned: !canMove });
+      return;
+    }
+    if (canMove) sendMove(from, to);
+    else plan({ from, to });
+  };
+
+  const onPromotion = (choice: Promotion, piece: PromotionPiece) => {
+    unlockSound();
+    if (choice.planned) {
+      plan({ from: choice.from, to: choice.to, promotion: piece });
+    } else {
+      sendMove(choice.from, choice.to, piece);
+    }
+    setPromotion(null);
+  };
+
+  return {
+    selected,
+    illegal,
+    promotion,
+    planned,
+    clear,
+    targets,
+    interactive: canMove || planning,
+    onSquareClick,
+    onDrop,
+    onPromotion,
+  };
+}
```

### `apps/client/src/features/game/model/use-game-sounds.ts` — новый файл

```diff
@@ -0,0 +1,35 @@
+import type { Color, GameStateDto } from '@chess/shared';
+import { useEffect, useRef } from 'react';
+
+import { lastMoveColor } from '@/entities/game';
+import { playSound } from '@/shared/lib/sound';
+
+interface UseGameSoundsOptions {
+  state: GameStateDto;
+  myColor: Color | null;
+}
+
+export function useGameSounds({ state, myColor }: UseGameSoundsOptions) {
+  const soundRef = useRef({
+    gameId: state.id,
+    moveCount: state.moves.length,
+    check: state.isCheck,
+  });
+
+  useEffect(() => {
+    const previous = soundRef.current;
+    if (previous.gameId !== state.id) {
+      soundRef.current = { gameId: state.id, moveCount: state.moves.length, check: state.isCheck };
+      return;
+    }
+    if (
+      myColor &&
+      state.moves.length > previous.moveCount &&
+      lastMoveColor(state.moves) === myColor
+    ) {
+      playSound('move');
+    }
+    if (state.isCheck && !previous.check) playSound('check');
+    soundRef.current = { gameId: state.id, moveCount: state.moves.length, check: state.isCheck };
+  }, [state, myColor]);
+}
```

### `apps/client/src/features/game/ui/GameBoardArea.tsx` — новый файл

```diff
@@ -0,0 +1,148 @@
+import type { Color, GameStateDto, Square } from '@chess/shared';
+
+import { kingSquare, type Premove, type PromotionPiece } from '@/entities/game';
+import type { Promotion } from '@/features/game/model/use-game-board';
+import { ru } from '@/shared/i18n';
+import { Piece } from '@/shared/ui';
+
+import { Board } from './Board';
+import { Clock } from './Clock';
+
+const PROMOTIONS: PromotionPiece[] = ['q', 'r', 'b', 'n'];
+
+interface GameBoardAreaProps {
+  state: GameStateDto;
+  myColor: Color | null;
+  connected: boolean;
+  getRttMs: () => number;
+  heldNeedsAction: boolean;
+  flipped: boolean;
+  onToggleFlip: () => void;
+  selected: Square | null;
+  targets: Square[];
+  illegal: Square | null;
+  planned: Premove | null;
+  interactive: boolean;
+  onSquareClick: (square: Square) => void;
+  onDrop: (from: Square, to: Square) => void;
+  promotion: Promotion | null;
+  onPromotion: (promotion: Promotion, piece: PromotionPiece) => void;
+}
+
+export function GameBoardArea({
+  state,
+  myColor,
+  connected,
+  getRttMs,
+  heldNeedsAction,
+  flipped,
+  onToggleFlip,
+  selected,
+  targets,
+  illegal,
+  planned,
+  interactive,
+  onSquareClick,
+  onDrop,
+  promotion,
+  onPromotion,
+}: GameBoardAreaProps) {
+  const topColor: Color = myColor === 'b' ? 'w' : 'b';
+  const bottomColor: Color = topColor === 'w' ? 'b' : 'w';
+  const effectiveStatusTone = state.status === 'finished' ? 'done' : 'idle';
+
+  const statusText = () => {
+    if (!connected) return ru.game.connecting;
+    if (state.status === 'finished') return ru.game.statusFinished;
+    if (state.status === 'waiting') return ru.game.statusWaiting;
+    if (myColor === null) return ru.game.statusSpectating;
+    if (myColor === state.turn) return ru.game.statusYourTurn;
+    return ru.game.statusOpponentTurn;
+  };
+
+  const checkSquare =
+    state.isCheck && state.status === 'in_progress'
+      ? kingSquare(state.fen, state.turn)
+      : null;
+  const lastMove = state.moves.at(-1);
+
+  return (
+    <div className="match-board-column">
+      <p className={`game-status game-status--${effectiveStatusTone}`} role="status">
+        <span className="game-status__dot" aria-hidden="true" />
+        {statusText()}
+        {state.isCheck && state.status === 'in_progress' && (
+          <span className="game-status__check">{ru.game.check}</span>
+        )}
+      </p>
+
+      <div className="board-clock board-clock--top">
+        <Clock
+          state={state}
+          color={topColor}
+          myColor={myColor}
+          connected={connected}
+          heldNeedsAction={heldNeedsAction}
+          getRttMs={getRttMs}
+        />
+      </div>
+
+      <div className="board-stage">
+        <Board
+          fen={state.fen}
+          myColor={myColor}
+          flipped={flipped}
+          selected={selected}
+          targets={targets}
+          illegalSquare={illegal}
+          lastMove={lastMove}
+          checkSquare={checkSquare}
+          premoveFrom={planned?.from ?? null}
+          premoveTo={planned?.to ?? null}
+          interactive={interactive}
+          onSquareClick={onSquareClick}
+          onDrop={onDrop}
+        />
+        {promotion && (
+          <div className="promotion promotion--overlay" role="group" aria-label={ru.game.promotion}>
+            <p className="field__label">{ru.game.promotion}</p>
+            <div className="promotion__choices">
+              {PROMOTIONS.map((piece) => (
+                <button
+                  key={piece}
+                  className="promotion__piece"
+                  type="button"
+                  onClick={() => onPromotion(promotion, piece)}
+                >
+                  <Piece type={piece} color={myColor ?? 'w'} />
+                  <span className="promotion__name">{ru.game.pieces[piece]}</span>
+                </button>
+              ))}
+            </div>
+          </div>
+        )}
+      </div>
+
+      <div className="board-clock board-clock--bottom">
+        <Clock
+          state={state}
+          color={bottomColor}
+          myColor={myColor}
+          connected={connected}
+          heldNeedsAction={heldNeedsAction}
+          getRttMs={getRttMs}
+        />
+      </div>
+
+      <div className="board-tools">
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          onClick={onToggleFlip}
+        >
+          {ru.game.flip}
+        </button>
+      </div>
+    </div>
+  );
+}
```

### `apps/client/src/features/game/ui/GameControls.tsx` — новый файл

```diff
@@ -0,0 +1,52 @@
+import type { GameStateDto } from '@chess/shared';
+
+import { ru } from '@/shared/i18n';
+
+interface GameControlsProps {
+  state: GameStateDto;
+  canAct: boolean;
+  confirming: boolean;
+  onDraw: () => void;
+  onTakeback: () => void;
+  onResign: () => void;
+}
+
+export function GameControls({
+  state,
+  canAct,
+  confirming,
+  onDraw,
+  onTakeback,
+  onResign,
+}: GameControlsProps) {
+  if (!canAct) return null;
+
+  return (
+    <div className="actions actions--game">
+      <button
+        className="button button--ghost"
+        type="button"
+        disabled={Boolean(state.drawOffer) || confirming}
+        onClick={onDraw}
+      >
+        {ru.game.drawOffer}
+      </button>
+      <button
+        className="button button--ghost"
+        type="button"
+        disabled={Boolean(state.takebackRequest)}
+        onClick={onTakeback}
+      >
+        {ru.game.takeback}
+      </button>
+      <button
+        className="button button--danger"
+        type="button"
+        disabled={confirming}
+        onClick={onResign}
+      >
+        {ru.game.resign}
+      </button>
+    </div>
+  );
+}
```

### `apps/client/src/features/game/ui/GameView.tsx` — изменён

```diff
@@ -1,28 +1,16 @@
-import type { Color, GameStateDto, RoomDto, Square } from '@chess/shared';
+import type { Color, GameStateDto, RoomDto } from '@chess/shared';
 import { WS_EVENTS } from '@chess/shared';
-import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
+import { type ReactNode, useEffect, useState } from 'react';
 
-import {
-  formatMove,
-  isLegalMove,
-  kingSquare,
-  lastMoveColor,
-  legalTargets,
-  type Notation,
-  pieceAt,
-  type Premove,
-  premoveTargets,
-  type PromotionPiece,
-} from '@/entities/game';
-import { usePremove } from '@/features/game/model/use-premove';
+import type { Notation } from '@/entities/game';
+import { useGameBoard } from '@/features/game/model/use-game-board';
+import { useGameSounds } from '@/features/game/model/use-game-sounds';
 import { getLocale, ru } from '@/shared/i18n';
-import { playSound, unlockSound } from '@/shared/lib/sound';
-import { Piece } from '@/shared/ui';
 
-import { Board } from './Board';
-import { Clock } from './Clock';
-
-type Promotion = { from: Square; to: Square; planned: boolean };
+import { GameBoardArea } from './GameBoardArea';
+import { GameControls } from './GameControls';
+import { HeldPanel } from './HeldPanel';
+import { MoveList } from './MoveList';
 
 interface GameViewProps {
   state: GameStateDto;
@@ -36,8 +24,6 @@ interface GameViewProps {
   heldActions?: ReactNode;
 }
 
-const PROMOTIONS: PromotionPiece[] = ['q', 'r', 'b', 'n'];
-
 export function GameView({
   state,
   room,
@@ -51,185 +37,29 @@ export function GameView({
 }: GameViewProps) {
   const myColor: Color | null =
     userId === room.whitePlayerId ? 'w' : userId === room.blackPlayerId ? 'b' : null;
-  const [selected, setSelected] = useState<Square | null>(null);
   const [flipped, setFlipped] = useState(myColor === 'b');
-  const [promotion, setPromotion] = useState<Promotion | null>(null);
-  const [illegal, setIllegal] = useState<Square | null>(null);
   const [notation, setNotation] = useState<Notation>('san');
   const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | null>(null);
   const russian = getLocale() === 'ru';
-  const soundRef = useRef({
-    gameId: state.id,
-    moveCount: state.moves.length,
-    check: state.isCheck,
-  });
 
-  useEffect(() => {
-    if (!illegal) return;
-    const timer = window.setTimeout(() => setIllegal(null), 700);
-    return () => window.clearTimeout(timer);
-  }, [illegal]);
-
-  useEffect(() => {
-    setSelected(null);
-    setPromotion(null);
-    setIllegal(null);
-  }, [state.fen]);
+  useGameSounds({ state, myColor });
 
   useEffect(() => {
     setConfirmAction(null);
   }, [state.id]);
 
-  useEffect(() => {
-    const previous = soundRef.current;
-    if (previous.gameId !== state.id) {
-      soundRef.current = { gameId: state.id, moveCount: state.moves.length, check: state.isCheck };
-      return;
-    }
-    if (
-      myColor &&
-      state.moves.length > previous.moveCount &&
-      lastMoveColor(state.moves) === myColor
-    ) {
-      playSound('move');
-    }
-    if (state.isCheck && !previous.check) playSound('check');
-    soundRef.current = { gameId: state.id, moveCount: state.moves.length, check: state.isCheck };
-  }, [state, myColor]);
-
-  const sendMove = useCallback(
-    (from: Square, to: Square, piece?: PromotionPiece) => {
-      send(WS_EVENTS.GAME.MOVE, {
-        gameId: state.id,
-        move: { from, to, ...(piece ? { promotion: piece } : {}) },
-        messageId: crypto.randomUUID(),
-        halfmove: state.moves.length + 1,
-        fenBefore: state.fen,
-        rttMs: getRttMs(),
-      });
-    },
-    [state, send, getRttMs],
-  );
-
-  const sendPlanned = useCallback(
-    (move: Premove) => sendMove(move.from, move.to, move.promotion),
-    [sendMove],
-  );
-  const { planned, plan, clear, canPlan } = usePremove({
-    state,
-    myColor,
-    connected,
-    onReady: sendPlanned,
-  });
-
-  const canMove =
-    state.status === 'in_progress' && myColor === state.turn && connected;
-  const planning =
-    state.status === 'in_progress' && myColor !== null && state.turn !== myColor;
-
-  const targets = useMemo(() => {
-    if (!selected) return [];
-    if (canMove) return legalTargets(state.fen, selected);
-    return myColor ? premoveTargets(state.fen, myColor, selected) : [];
-  }, [state.fen, selected, canMove, myColor]);
-
-  const handleSquare = (square: Square) => {
-    if (myColor) unlockSound();
-    if (!canMove && !planning) {
-      setSelected(null);
-      setPromotion(null);
-      return;
-    }
-    if (selected && targets.includes(square)) {
-      const piece = pieceAt(state.fen, selected);
-      if (piece?.type === 'p' && (square[1] === '8' || square[1] === '1')) {
-        setSelected(null);
-        setPromotion({ from: selected, to: square, planned: !canMove });
-        return;
-      }
-      setPromotion(null);
-      if (canMove) sendMove(selected, square);
-      else plan({ from: selected, to: square });
-      setSelected(null);
-      return;
-    }
-    if (selected) {
-      const target = pieceAt(state.fen, square);
-      if (target?.color !== myColor) {
-        setIllegal(square);
-        return;
-      }
-    }
-    setPromotion(null);
-    const piece = pieceAt(state.fen, square);
-    setSelected(piece?.color === myColor ? square : null);
-  };
-
-  const handleDrop = (from: Square, to: Square) => {
-    if (myColor) unlockSound();
-    setPromotion(null);
-    if (!canMove && !planning) return;
-    const piece = pieceAt(state.fen, from);
-    if (piece?.color !== myColor) return;
-    setSelected(null);
-    const legal = canMove ? isLegalMove(state.fen, from, to) : canPlan(from, to);
-    if (!legal) {
-      setIllegal(to);
-      return;
-    }
-    if (piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
-      setPromotion({ from, to, planned: !canMove });
-      return;
-    }
-    if (canMove) sendMove(from, to);
-    else plan({ from, to });
-  };
+  const board = useGameBoard({ state, myColor, connected, send, getRttMs });
 
   const act = (event: string) => send(event, { gameId: state.id });
-  const checkSquare =
-    state.isCheck && state.status === 'in_progress'
-      ? kingSquare(state.fen, state.turn)
-      : null;
-  const lastMove = state.moves.at(-1);
   const isPlayer = myColor !== null;
   const canAct = connected && isPlayer && state.status === 'in_progress';
   const drawByMe = Boolean(state.drawOffer && state.drawOffer.by === myColor);
-  const drawByThem = Boolean(
-    state.drawOffer && isPlayer && state.drawOffer.by !== myColor,
-  );
-  const takebackByMe = Boolean(
-    state.takebackRequest && state.takebackRequest.by === myColor,
-  );
+  const drawByThem = Boolean(state.drawOffer && isPlayer && state.drawOffer.by !== myColor);
+  const takebackByMe = Boolean(state.takebackRequest && state.takebackRequest.by === myColor);
   const takebackByThem = Boolean(
     state.takebackRequest && isPlayer && state.takebackRequest.by !== myColor,
   );
-
-  const result =
-    state.status === 'finished'
-      ? state.winner === 'draw'
-        ? ru.game.draw
-        : state.winner
-          ? `${ru.game.winner}: ${state.winner === 'w' ? ru.room.white : ru.room.black}`
-          : ru.game.result
-      : state.isCheck
-        ? ru.game.check
-        : '';
-  const status = !connected
-    ? ru.game.connecting
-    : state.status === 'finished'
-      ? ru.game.statusFinished
-      : state.status === 'waiting'
-        ? ru.game.statusWaiting
-        : myColor === null
-          ? ru.game.statusSpectating
-          : myColor === state.turn
-            ? ru.game.statusYourTurn
-            : ru.game.statusOpponentTurn;
   const heldNeedsAction = drawByThem || takebackByThem || Boolean(confirmAction);
-  const heldTone = heldNeedsAction ? 'active' : state.status === 'finished' ? 'done' : 'idle';
-  const effectiveStatusTone = state.status === 'finished' ? 'done' : 'idle';
-  const topColor: Color = myColor === 'b' ? 'w' : 'b';
-  const bottomColor: Color = topColor === 'w' ? 'b' : 'w';
 
   return (
     <>
@@ -247,254 +77,56 @@ export function GameView({
         </p>
       )}
       <div className="match-card match-card--live">
-        <div className="match-board-column">
-          <p className={`game-status game-status--${effectiveStatusTone}`} role="status">
-            <span className="game-status__dot" aria-hidden="true" />
-            {status}
-            {state.isCheck && state.status === 'in_progress' && (
-              <span className="game-status__check">{ru.game.check}</span>
-            )}
-          </p>
-
-          <div className="board-clock board-clock--top">
-            <Clock
-              state={state}
-              color={topColor}
-              myColor={myColor}
-              connected={connected}
-              heldNeedsAction={heldNeedsAction}
-              getRttMs={getRttMs}
-            />
-          </div>
-
-          <div className="board-stage">
-            <Board
-              fen={state.fen}
-              myColor={myColor}
-              flipped={flipped}
-              selected={selected}
-              targets={targets}
-              illegalSquare={illegal}
-              lastMove={lastMove}
-              checkSquare={checkSquare}
-              premoveFrom={planned?.from ?? null}
-              premoveTo={planned?.to ?? null}
-              interactive={canMove || planning}
-              onSquareClick={handleSquare}
-              onDrop={handleDrop}
-            />
-            {promotion && (
-              <div className="promotion promotion--overlay" role="group" aria-label={ru.game.promotion}>
-                <p className="field__label">{ru.game.promotion}</p>
-                <div className="promotion__choices">
-                  {PROMOTIONS.map((piece) => (
-                    <button
-                      key={piece}
-                      className="promotion__piece"
-                      type="button"
-                      onClick={() => {
-                        unlockSound();
-                        if (promotion.planned) {
-                          plan({ from: promotion.from, to: promotion.to, promotion: piece });
-                        } else {
-                          sendMove(promotion.from, promotion.to, piece);
-                        }
-                        setPromotion(null);
-                      }}
-                    >
-                      <Piece type={piece} color={myColor ?? 'w'} />
-                      <span className="promotion__name">{ru.game.pieces[piece]}</span>
-                    </button>
-                  ))}
-                </div>
-              </div>
-            )}
-          </div>
-
-          <div className="board-clock board-clock--bottom">
-            <Clock
-              state={state}
-              color={bottomColor}
-              myColor={myColor}
-              connected={connected}
-              heldNeedsAction={heldNeedsAction}
-              getRttMs={getRttMs}
-            />
-          </div>
-
-          <div className="board-tools">
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              onClick={() => setFlipped((value) => !value)}
-            >
-              {ru.game.flip}
-            </button>
-          </div>
-        </div>
+        <GameBoardArea
+          state={state}
+          myColor={myColor}
+          connected={connected}
+          getRttMs={getRttMs}
+          heldNeedsAction={heldNeedsAction}
+          flipped={flipped}
+          onToggleFlip={() => setFlipped((value) => !value)}
+          selected={board.selected}
+          targets={board.targets}
+          illegal={board.illegal}
+          planned={board.planned}
+          interactive={board.interactive}
+          onSquareClick={board.onSquareClick}
+          onDrop={board.onDrop}
+          promotion={board.promotion}
+          onPromotion={board.onPromotion}
+        />
 
         <div className="match-panel">
-        <div className={`held-slot held-slot--${heldTone}`} aria-live="polite">
-          {confirmAction ? (
-            <div className="held-slot__body" role="alertdialog">
-              <p>{confirmAction === 'resign' ? ru.game.resignConfirm : ru.game.drawConfirm}</p>
-              <div className="actions">
-                <button
-                  className={confirmAction === 'resign' ? 'button button--danger' : 'button'}
-                  type="button"
-                  onClick={() => {
-                    act(
-                      confirmAction === 'resign'
-                        ? WS_EVENTS.GAME.RESIGN
-                        : WS_EVENTS.GAME.DRAW_OFFER,
-                    );
-                    setConfirmAction(null);
-                  }}
-                >
-                  {ru.game.confirm}
-                </button>
-                <button
-                  className="button button--ghost"
-                  type="button"
-                  onClick={() => setConfirmAction(null)}
-                >
-                  {ru.game.cancelAction}
-                </button>
-              </div>
-            </div>
-          ) : drawByThem ? (
-            <div className="held-slot__body">
-              <p>{ru.game.drawPendingTheirs}</p>
-              <div className="actions">
-                <button className="button" type="button" onClick={() => act(WS_EVENTS.GAME.DRAW_ACCEPT)}>
-                  {ru.game.drawAccept}
-                </button>
-                <button
-                  className="button button--ghost"
-                  type="button"
-                  onClick={() => act(WS_EVENTS.GAME.DRAW_DECLINE)}
-                >
-                  {ru.game.drawDecline}
-                </button>
-              </div>
-            </div>
-          ) : takebackByThem ? (
-            <div className="held-slot__body">
-              <p>{ru.game.takebackPendingTheirs}</p>
-              <div className="actions">
-                <button
-                  className="button"
-                  type="button"
-                  onClick={() => act(WS_EVENTS.GAME.TAKEBACK_ACCEPT)}
-                >
-                  {ru.game.takebackAccept}
-                </button>
-                <button
-                  className="button button--ghost"
-                  type="button"
-                  onClick={() => act(WS_EVENTS.GAME.TAKEBACK_DECLINE)}
-                >
-                  {ru.game.takebackDecline}
-                </button>
-              </div>
-            </div>
-          ) : drawByMe ? (
-            <p className="held-slot__body">{ru.game.drawPendingMine}</p>
-          ) : takebackByMe ? (
-            <p className="held-slot__body">{ru.game.takebackPendingMine}</p>
-          ) : planned ? (
-            <div className="held-slot__body">
-              <span>
-                {ru.game.premovePlanned}: {planned.from} → {planned.to}
-              </span>
-              <button className="button button--ghost button--small" type="button" onClick={clear}>
-                {ru.game.premoveCancel}
-              </button>
-            </div>
-          ) : state.status === 'finished' ? (
-            <div className="held-slot__body">
-              <p className="held-slot__title">{result}</p>
-              {state.reason && <p className="room-hint">{ru.game.reason[state.reason]}</p>}
-              {heldActions}
-            </div>
-          ) : illegal ? (
-            <p className="held-slot__body held-slot__body--error" role="status">
-              {ru.game.illegalMove}
-            </p>
-          ) : (
-            <p className="held-slot__empty">{ru.game.heldEmpty}</p>
-          )}
-        </div>
-
-        <div className="moves-block">
-          <div className="moves-head">
-            <h3 className="field__label">{ru.game.moves}</h3>
-            <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
-              <button
-                type="button"
-                aria-pressed={notation === 'san'}
-                onClick={() => setNotation('san')}
-              >
-                {ru.game.notationSan}
-              </button>
-              <button
-                type="button"
-                aria-pressed={notation === 'uci'}
-                onClick={() => setNotation('uci')}
-              >
-                {ru.game.notationUci}
-              </button>
-            </div>
-          </div>
-          {state.moves.length === 0 ? (
-            <p className="room-hint">{ru.game.noMoves}</p>
-          ) : (
-            <ol className="moves">
-              {Array.from({ length: Math.ceil(state.moves.length / 2) }, (_, index) => (
-                <li key={index}>
-                  <span className="moves__num">{index + 1}.</span>{' '}
-                  {state.moves[index * 2]
-                    ? formatMove(state.moves[index * 2], notation, russian)
-                    : ''}{' '}
-                  {state.moves[index * 2 + 1]
-                    ? formatMove(state.moves[index * 2 + 1], notation, russian)
-                    : ''}
-                </li>
-              ))}
-            </ol>
-          )}
+          <HeldPanel
+            state={state}
+            drawByMe={drawByMe}
+            drawByThem={drawByThem}
+            takebackByMe={takebackByMe}
+            takebackByThem={takebackByThem}
+            confirmAction={confirmAction}
+            onAct={act}
+            onCancelConfirm={() => setConfirmAction(null)}
+            planned={board.planned}
+            onClearPremove={board.clear}
+            illegal={board.illegal}
+            heldActions={heldActions}
+            heldNeedsAction={heldNeedsAction}
+          />
+          <MoveList
+            moves={state.moves}
+            notation={notation}
+            onNotationChange={setNotation}
+            russian={russian}
+          />
+          <GameControls
+            state={state}
+            canAct={canAct}
+            confirming={confirmAction !== null}
+            onDraw={() => setConfirmAction('draw')}
+            onTakeback={() => act(WS_EVENTS.GAME.TAKEBACK_REQUEST)}
+            onResign={() => setConfirmAction('resign')}
+          />
         </div>
-
-        {canAct && (
-          <div className="actions actions--game">
-            <button
-              className="button button--ghost"
-              type="button"
-              disabled={Boolean(state.drawOffer) || confirmAction !== null}
-              onClick={() => setConfirmAction('draw')}
-            >
-              {ru.game.drawOffer}
-            </button>
-            <button
-              className="button button--ghost"
-              type="button"
-              disabled={Boolean(state.takebackRequest)}
-              onClick={() => act(WS_EVENTS.GAME.TAKEBACK_REQUEST)}
-            >
-              {ru.game.takeback}
-            </button>
-            <button
-              className="button button--danger"
-              type="button"
-              disabled={confirmAction !== null}
-              onClick={() => setConfirmAction('resign')}
-            >
-              {ru.game.resign}
-            </button>
-          </div>
-        )}
-
-      </div>
       </div>
     </>
   );
```

### `apps/client/src/features/game/ui/HeldPanel.tsx` — новый файл

```diff
@@ -0,0 +1,159 @@
+import type { GameStateDto, Square } from '@chess/shared';
+import { WS_EVENTS } from '@chess/shared';
+import { type ReactNode } from 'react';
+
+import type { Premove } from '@/entities/game';
+import { ru } from '@/shared/i18n';
+
+type ConfirmAction = 'resign' | 'draw' | null;
+
+interface HeldPanelProps {
+  state: GameStateDto;
+  drawByMe: boolean;
+  drawByThem: boolean;
+  takebackByMe: boolean;
+  takebackByThem: boolean;
+  confirmAction: ConfirmAction;
+  onAct: (event: string) => void;
+  onCancelConfirm: () => void;
+  planned: Premove | null;
+  onClearPremove: () => void;
+  illegal: Square | null;
+  heldActions?: ReactNode;
+  heldNeedsAction: boolean;
+}
+
+export function HeldPanel({
+  state,
+  drawByMe,
+  drawByThem,
+  takebackByMe,
+  takebackByThem,
+  confirmAction,
+  onAct,
+  onCancelConfirm,
+  planned,
+  onClearPremove,
+  illegal,
+  heldActions,
+  heldNeedsAction,
+}: HeldPanelProps) {
+  const heldTone = heldNeedsAction ? 'active' : state.status === 'finished' ? 'done' : 'idle';
+
+  const resultText = () => {
+    if (state.status !== 'finished') return state.isCheck ? ru.game.check : '';
+    if (state.winner === 'draw') return ru.game.draw;
+    if (state.winner) {
+      return `${ru.game.winner}: ${state.winner === 'w' ? ru.room.white : ru.room.black}`;
+    }
+    return ru.game.result;
+  };
+
+  const body = () => {
+    if (confirmAction) {
+      return (
+        <div className="held-slot__body" role="alertdialog">
+          <p>{confirmAction === 'resign' ? ru.game.resignConfirm : ru.game.drawConfirm}</p>
+          <div className="actions">
+            <button
+              className={confirmAction === 'resign' ? 'button button--danger' : 'button'}
+              type="button"
+              onClick={() => {
+                onAct(
+                  confirmAction === 'resign'
+                    ? WS_EVENTS.GAME.RESIGN
+                    : WS_EVENTS.GAME.DRAW_OFFER,
+                );
+                onCancelConfirm();
+              }}
+            >
+              {ru.game.confirm}
+            </button>
+            <button className="button button--ghost" type="button" onClick={onCancelConfirm}>
+              {ru.game.cancelAction}
+            </button>
+          </div>
+        </div>
+      );
+    }
+    if (drawByThem) {
+      return (
+        <div className="held-slot__body">
+          <p>{ru.game.drawPendingTheirs}</p>
+          <div className="actions">
+            <button className="button" type="button" onClick={() => onAct(WS_EVENTS.GAME.DRAW_ACCEPT)}>
+              {ru.game.drawAccept}
+            </button>
+            <button
+              className="button button--ghost"
+              type="button"
+              onClick={() => onAct(WS_EVENTS.GAME.DRAW_DECLINE)}
+            >
+              {ru.game.drawDecline}
+            </button>
+          </div>
+        </div>
+      );
+    }
+    if (takebackByThem) {
+      return (
+        <div className="held-slot__body">
+          <p>{ru.game.takebackPendingTheirs}</p>
+          <div className="actions">
+            <button
+              className="button"
+              type="button"
+              onClick={() => onAct(WS_EVENTS.GAME.TAKEBACK_ACCEPT)}
+            >
+              {ru.game.takebackAccept}
+            </button>
+            <button
+              className="button button--ghost"
+              type="button"
+              onClick={() => onAct(WS_EVENTS.GAME.TAKEBACK_DECLINE)}
+            >
+              {ru.game.takebackDecline}
+            </button>
+          </div>
+        </div>
+      );
+    }
+    if (drawByMe) return <p className="held-slot__body">{ru.game.drawPendingMine}</p>;
+    if (takebackByMe) return <p className="held-slot__body">{ru.game.takebackPendingMine}</p>;
+    if (planned) {
+      return (
+        <div className="held-slot__body">
+          <span>
+            {ru.game.premovePlanned}: {planned.from} → {planned.to}
+          </span>
+          <button className="button button--ghost button--small" type="button" onClick={onClearPremove}>
+            {ru.game.premoveCancel}
+          </button>
+        </div>
+      );
+    }
+    if (state.status === 'finished') {
+      return (
+        <div className="held-slot__body">
+          <p className="held-slot__title">{resultText()}</p>
+          {state.reason && <p className="room-hint">{ru.game.reason[state.reason]}</p>}
+          {heldActions}
+        </div>
+      );
+    }
+    if (illegal) {
+      return (
+        <p className="held-slot__body held-slot__body--error" role="status">
+          {ru.game.illegalMove}
+        </p>
+      );
+    }
+    return <p className="held-slot__empty">{ru.game.heldEmpty}</p>;
+  };
+
+  return (
+    <div className={`held-slot held-slot--${heldTone}`} aria-live="polite">
+      {body()}
+    </div>
+  );
+}
```

### `apps/client/src/features/game/ui/MoveList.tsx` — новый файл

```diff
@@ -0,0 +1,50 @@
+import type { GameStateDto } from '@chess/shared';
+
+import { formatMove, type Notation } from '@/entities/game';
+import { ru } from '@/shared/i18n';
+
+interface MoveListProps {
+  moves: GameStateDto['moves'];
+  notation: Notation;
+  onNotationChange: (notation: Notation) => void;
+  russian: boolean;
+}
+
+export function MoveList({ moves, notation, onNotationChange, russian }: MoveListProps) {
+  return (
+    <div className="moves-block">
+      <div className="moves-head">
+        <h3 className="field__label">{ru.game.moves}</h3>
+        <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
+          <button
+            type="button"
+            aria-pressed={notation === 'san'}
+            onClick={() => onNotationChange('san')}
+          >
+            {ru.game.notationSan}
+          </button>
+          <button
+            type="button"
+            aria-pressed={notation === 'uci'}
+            onClick={() => onNotationChange('uci')}
+          >
+            {ru.game.notationUci}
+          </button>
+        </div>
+      </div>
+      {moves.length === 0 ? (
+        <p className="room-hint">{ru.game.noMoves}</p>
+      ) : (
+        <ol className="moves">
+          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => (
+            <li key={index}>
+              <span className="moves__num">{index + 1}.</span>{' '}
+              {moves[index * 2] ? formatMove(moves[index * 2], notation, russian) : ''}{' '}
+              {moves[index * 2 + 1] ? formatMove(moves[index * 2 + 1], notation, russian) : ''}
+            </li>
+          ))}
+        </ol>
+      )}
+    </div>
+  );
+}
```

### `apps/client/src/features/history/ui/HistoryFilters.tsx` — новый файл

```diff
@@ -0,0 +1,187 @@
+import { useEffect, useRef } from 'react';
+import { useForm } from 'react-hook-form';
+
+import type { HistoryListParams } from '@/entities/history';
+import { serializeListParams } from '@/features/history/model/journal';
+import { ru } from '@/shared/i18n';
+
+import { PgnExportButton } from './HistoryPgnActions';
+
+type Filters = {
+  result: '' | 'win' | 'loss' | 'draw';
+  category: '' | 'bullet' | 'blitz' | 'rapid';
+  color: '' | 'w' | 'b';
+  opponent: string;
+  from: string;
+  to: string;
+};
+
+type FilterKey = Exclude<keyof HistoryListParams, 'page'>;
+
+type Props = {
+  params: HistoryListParams;
+  onApply: (search: string) => void;
+  onClear: () => void;
+  onExportError: (message: string) => void;
+};
+
+function toFilters(params: HistoryListParams): Filters {
+  return {
+    result: params.result ?? '',
+    category: params.category ?? '',
+    color: params.color ?? '',
+    opponent: params.opponent ?? '',
+    from: params.from ?? '',
+    to: params.to ?? '',
+  };
+}
+
+export function HistoryFilters({ params, onApply, onClear, onExportError }: Props) {
+  const { register, handleSubmit, reset } = useForm<Filters>({ defaultValues: toFilters(params) });
+  const filtersRef = useRef<HTMLDetailsElement>(null);
+  const applied = chips(params);
+
+  useEffect(() => reset(toFilters(params)), [params, reset]);
+
+  const apply = handleSubmit((values) => {
+    onApply(
+      serializeListParams({
+        ...params,
+        page: 1,
+        result: values.result || undefined,
+        category: values.category || undefined,
+        color: values.color || undefined,
+        opponent: values.opponent || undefined,
+        from: values.from || undefined,
+        to: values.to || undefined,
+      }),
+    );
+    if (filtersRef.current) filtersRef.current.open = false;
+  });
+
+  const clear = () => {
+    reset(toFilters({}));
+    onClear();
+  };
+
+  return (
+    <details className="journal-filter" ref={filtersRef}>
+      <summary className="journal-filter__toggle">
+        {ru.history.filters}
+        {applied.length > 0 && <span className="journal-filter__count">{applied.length}</span>}
+      </summary>
+      <form className="journal-filter__form" onSubmit={apply}>
+        <label className="field">
+          <span className="field__label">{ru.history.result}</span>
+          <select className="field__input" {...register('result')}>
+            <option value="">{ru.history.all}</option>
+            <option value="win">{ru.history.win}</option>
+            <option value="loss">{ru.history.loss}</option>
+            <option value="draw">{ru.history.draw}</option>
+          </select>
+        </label>
+        <label className="field">
+          <span className="field__label">{ru.history.category}</span>
+          <select className="field__input" {...register('category')}>
+            <option value="">{ru.history.all}</option>
+            <option value="bullet">{ru.profile.bullet}</option>
+            <option value="blitz">{ru.profile.blitz}</option>
+            <option value="rapid">{ru.profile.rapid}</option>
+          </select>
+        </label>
+        <label className="field">
+          <span className="field__label">{ru.history.color}</span>
+          <select className="field__input" {...register('color')}>
+            <option value="">{ru.history.all}</option>
+            <option value="w">{ru.room.white}</option>
+            <option value="b">{ru.room.black}</option>
+          </select>
+        </label>
+        <label className="field">
+          <span className="field__label">{ru.history.opponent}</span>
+          <input className="field__input" {...register('opponent')} />
+        </label>
+        <label className="field">
+          <span className="field__label">{ru.history.from}</span>
+          <input className="field__input" type="date" {...register('from')} />
+        </label>
+        <label className="field">
+          <span className="field__label">{ru.history.to}</span>
+          <input className="field__input" type="date" {...register('to')} />
+        </label>
+        <div className="actions journal-filter__actions">
+          <button className="button button--small" type="submit">
+            {ru.history.apply}
+          </button>
+          <button className="button button--ghost button--small" type="button" onClick={clear}>
+            {ru.history.reset}
+          </button>
+          <PgnExportButton params={params} onError={onExportError} />
+        </div>
+      </form>
+    </details>
+  );
+}
+
+type AppliedProps = {
+  params: HistoryListParams;
+  onApply: (search: string) => void;
+  onClear: () => void;
+};
+
+function chips(params: HistoryListParams): { key: FilterKey; label: string }[] {
+  const result: { key: FilterKey; label: string }[] = [];
+  if (params.result) result.push({ key: 'result', label: ru.history[params.result] });
+  if (params.category) {
+    result.push({
+      key: 'category',
+      label: `${ru.history.category}: ${ru.profile[params.category]}`,
+    });
+  }
+  if (params.color) {
+    result.push({
+      key: 'color',
+      label: `${ru.history.color}: ${params.color === 'w' ? ru.room.white : ru.room.black}`,
+    });
+  }
+  if (params.opponent) {
+    result.push({ key: 'opponent', label: `${ru.history.opponent}: ${params.opponent}` });
+  }
+  if (params.from) result.push({ key: 'from', label: `${ru.history.from}: ${params.from}` });
+  if (params.to) result.push({ key: 'to', label: `${ru.history.to}: ${params.to}` });
+  return result;
+}
+
+export function AppliedFilters({ params, onApply, onClear }: AppliedProps) {
+  const applied = chips(params);
+  const removeFilter = (key: FilterKey) => {
+    const next: HistoryListParams = { ...params, page: 1 };
+    delete next[key];
+    onApply(serializeListParams(next));
+  };
+
+  if (applied.length === 0) return null;
+
+  return (
+    <ul className="journal-chips" aria-label={ru.history.appliedFilters}>
+      {applied.map((chip) => (
+        <li key={chip.key}>
+          <button
+            className="journal-chip"
+            type="button"
+            aria-label={`${ru.history.removeFilter}: ${chip.label}`}
+            onClick={() => removeFilter(chip.key)}
+          >
+            {chip.label}
+            <span aria-hidden="true">×</span>
+          </button>
+        </li>
+      ))}
+      <li>
+        <button className="journal-chip journal-chip--reset" type="button" onClick={onClear}>
+          {ru.history.resetAll}
+        </button>
+      </li>
+    </ul>
+  );
+}
```

### `apps/client/src/features/history/ui/HistoryGames.tsx` — новый файл

```diff
@@ -0,0 +1,112 @@
+import type { GameHistoryItemDto } from '@chess/shared';
+import type { RefObject } from 'react';
+import { Link } from 'react-router-dom';
+
+import type { HistoryListParams } from '@/entities/history';
+import { groupByMonth, serializeListParams, shortDate } from '@/features/history/model/journal';
+import { useHistoryPages } from '@/features/history/model/use-history';
+import { getLocale, ru } from '@/shared/i18n';
+
+type Props = {
+  list: ReturnType<typeof useHistoryPages>;
+  params: HistoryListParams;
+  onPageChange: (page: number) => void;
+  importRef: RefObject<HTMLDetailsElement | null>;
+};
+
+function opponentName(game: GameHistoryItemDto): string {
+  return game.myColor === 'w'
+    ? (game.blackName ?? game.blackPlayerId ?? '—')
+    : (game.whiteName ?? game.whitePlayerId ?? '—');
+}
+
+export function HistoryGames({ list, params, onPageChange, importRef }: Props) {
+  const { data, hasNextPage, isFetchingNextPage, isLoading, error } = list;
+  const page = params.page ?? 1;
+  const items = data?.pages.flatMap((result) => result.items) ?? [];
+  const groups = groupByMonth(
+    items,
+    getLocale() === 'ru' ? 'ru-RU' : 'en-US',
+    ru.history.undated,
+  );
+  const back = serializeListParams(params);
+  const detailPath = (id: string) =>
+    `/history/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`;
+
+  return (
+    <>
+      {isLoading && <p className="page-loader">{ru.common.loading}</p>}
+      {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
+
+      {data && items.length === 0 && !isLoading && (
+        <section className="journal-blank">
+          <h2 className="journal-blank__title">{ru.history.emptyTitle}</h2>
+          <p className="journal-blank__hint">{ru.history.emptyHint}</p>
+          <div className="actions">
+            <Link className="button" to="/room">
+              {ru.history.playGame}
+            </Link>
+            <button
+              className="button button--ghost"
+              type="button"
+              onClick={() => {
+                if (importRef.current) importRef.current.open = true;
+              }}
+            >
+              {ru.history.importTitle}
+            </button>
+          </div>
+        </section>
+      )}
+
+      {data && items.length > 0 && (
+        <div className="journal-games">
+          {groups.map((group) => (
+            <section className="journal-month" key={group.key}>
+              <h2 className="journal-month__label">{group.label}</h2>
+              <div className="journal-month__entries">
+                {group.items.map((game, index) => (
+                  <Link
+                    className={`journal-game journal-game--${game.result}${index === 0 ? ' journal-game--lead' : ''}`}
+                    key={game.id}
+                    to={detailPath(game.id)}
+                  >
+                    <time className="journal-game__date" dateTime={game.startedAt}>
+                      {shortDate(game.startedAt)}
+                    </time>
+                    <span className="journal-game__body">
+                      <span className="journal-game__top">
+                        <strong className="journal-game__opponent">{opponentName(game)}</strong>
+                        <span className={`journal-game__result journal-game__result--${game.result}`}>
+                          {ru.history[game.result]}
+                        </span>
+                      </span>
+                      <span className="journal-game__meta">
+                        {game.myColor === 'w' ? ru.room.white : ru.room.black} ·{' '}
+                        {game.category ? ru.profile[game.category] : '—'} · {game.plies}{' '}
+                        {ru.history.plies}
+                        {game.isImported && (
+                          <span className="journal-game__imported"> · {ru.history.importedNote}</span>
+                        )}
+                      </span>
+                    </span>
+                  </Link>
+                ))}
+              </div>
+            </section>
+          ))}
+          {hasNextPage && (
+            <button
+              className="button button--ghost journal-more"
+              type="button"
+              disabled={isFetchingNextPage}
+              onClick={() => onPageChange(page + 1)}
+            >
+              {ru.history.showMore(data.pages[0]?.total ?? 0)}
+            </button>
+          )}
+        </div>
+      )}
+    </>
+  );
+}
```

### `apps/client/src/features/history/ui/HistoryList.tsx` — изменён

```diff
@@ -1,343 +1,50 @@
-import type { GameHistoryItemDto } from '@chess/shared';
 import { useEffect, useMemo, useRef, useState } from 'react';
-import { useForm } from 'react-hook-form';
-import { Link, useSearchParams } from 'react-router-dom';
+import { useSearchParams } from 'react-router-dom';
 
-import { exportAllPgn, type HistoryListParams } from '@/entities/history';
-import {
-  groupByMonth,
-  parseListParams,
-  serializeListParams,
-  shortDate,
-} from '@/features/history/model/journal';
-import { useHistoryPages, useImportPgn } from '@/features/history/model/use-history';
-import { getLocale, ru } from '@/shared/i18n';
+import { parseListParams, serializeListParams } from '@/features/history/model/journal';
+import { useHistoryPages } from '@/features/history/model/use-history';
 
-type Filters = {
-  result: '' | 'win' | 'loss' | 'draw';
-  category: '' | 'bullet' | 'blitz' | 'rapid';
-  color: '' | 'w' | 'b';
-  opponent: string;
-  from: string;
-  to: string;
-};
-
-type FilterKey = Exclude<keyof HistoryListParams, 'page'>;
-
-function toFilters(params: HistoryListParams): Filters {
-  return {
-    result: params.result ?? '',
-    category: params.category ?? '',
-    color: params.color ?? '',
-    opponent: params.opponent ?? '',
-    from: params.from ?? '',
-    to: params.to ?? '',
-  };
-}
-
-function download(text: string, name: string): void {
-  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
-  const anchor = document.createElement('a');
-  anchor.href = url;
-  anchor.download = name;
-  anchor.click();
-  URL.revokeObjectURL(url);
-}
-
-function opponentName(game: GameHistoryItemDto): string {
-  return game.myColor === 'w'
-    ? (game.blackName ?? game.blackPlayerId ?? '—')
-    : (game.whiteName ?? game.whitePlayerId ?? '—');
-}
+import { AppliedFilters, HistoryFilters } from './HistoryFilters';
+import { HistoryGames } from './HistoryGames';
+import { HistoryImport } from './HistoryPgnActions';
 
 export function HistoryList() {
   const [searchParams, setSearchParams] = useSearchParams();
   const search = searchParams.toString();
   const params = useMemo(() => parseListParams(search), [search]);
   const page = params.page ?? 1;
-  const { register, handleSubmit, reset } = useForm<Filters>({ defaultValues: toFilters(params) });
   const list = useHistoryPages(params);
-  const importing = useImportPgn();
-  const [pgn, setPgn] = useState('');
   const [exportError, setExportError] = useState('');
-  const filtersRef = useRef<HTMLDetailsElement>(null);
   const importRef = useRef<HTMLDetailsElement>(null);
 
-  useEffect(() => reset(toFilters(params)), [params, reset]);
-
-  const { data, hasNextPage, isFetchingNextPage, isLoading, error, fetchNextPage } = list;
+  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = list;
   useEffect(() => {
     if (data && hasNextPage && !isFetchingNextPage && data.pages.length < page) {
       void fetchNextPage();
     }
   }, [data, hasNextPage, isFetchingNextPage, fetchNextPage, page]);
 
-  const apply = handleSubmit((values) => {
-    setSearchParams(
-      serializeListParams({
-        ...params,
-        page: 1,
-        result: values.result || undefined,
-        category: values.category || undefined,
-        color: values.color || undefined,
-        opponent: values.opponent || undefined,
-        from: values.from || undefined,
-        to: values.to || undefined,
-      }),
-    );
-    if (filtersRef.current) filtersRef.current.open = false;
-  });
-
-  const removeFilter = (key: FilterKey) => {
-    const next: HistoryListParams = { ...params, page: 1 };
-    delete next[key];
-    setSearchParams(serializeListParams(next));
-  };
-
-  const chips: { key: FilterKey; label: string }[] = [];
-  if (params.result) chips.push({ key: 'result', label: ru.history[params.result] });
-  if (params.category) {
-    chips.push({
-      key: 'category',
-      label: `${ru.history.category}: ${ru.profile[params.category]}`,
-    });
-  }
-  if (params.color) {
-    chips.push({
-      key: 'color',
-      label: `${ru.history.color}: ${params.color === 'w' ? ru.room.white : ru.room.black}`,
-    });
-  }
-  if (params.opponent) {
-    chips.push({ key: 'opponent', label: `${ru.history.opponent}: ${params.opponent}` });
-  }
-  if (params.from) chips.push({ key: 'from', label: `${ru.history.from}: ${params.from}` });
-  if (params.to) chips.push({ key: 'to', label: `${ru.history.to}: ${params.to}` });
-
-  const items = data?.pages.flatMap((result) => result.items) ?? [];
-  const groups = groupByMonth(
-    items,
-    getLocale() === 'ru' ? 'ru-RU' : 'en-US',
-    ru.history.undated,
-  );
-  const back = serializeListParams(params);
-  const detailPath = (id: string) =>
-    `/history/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`;
+  const onApply = (next: string) => setSearchParams(next);
+  const onClear = () => setSearchParams('');
+  const onPageChange = (next: number) =>
+    setSearchParams(serializeListParams({ ...params, page: next }));
 
   return (
     <div className="journal-games-page">
       <div className="journal-toolbar">
-        <details className="journal-filter" ref={filtersRef}>
-          <summary className="journal-filter__toggle">
-            {ru.history.filters}
-            {chips.length > 0 && <span className="journal-filter__count">{chips.length}</span>}
-          </summary>
-          <form className="journal-filter__form" onSubmit={apply}>
-            <label className="field">
-              <span className="field__label">{ru.history.result}</span>
-              <select className="field__input" {...register('result')}>
-                <option value="">{ru.history.all}</option>
-                <option value="win">{ru.history.win}</option>
-                <option value="loss">{ru.history.loss}</option>
-                <option value="draw">{ru.history.draw}</option>
-              </select>
-            </label>
-            <label className="field">
-              <span className="field__label">{ru.history.category}</span>
-              <select className="field__input" {...register('category')}>
-                <option value="">{ru.history.all}</option>
-                <option value="bullet">{ru.profile.bullet}</option>
-                <option value="blitz">{ru.profile.blitz}</option>
-                <option value="rapid">{ru.profile.rapid}</option>
-              </select>
-            </label>
-            <label className="field">
-              <span className="field__label">{ru.history.color}</span>
-              <select className="field__input" {...register('color')}>
-                <option value="">{ru.history.all}</option>
-                <option value="w">{ru.room.white}</option>
-                <option value="b">{ru.room.black}</option>
-              </select>
-            </label>
-            <label className="field">
-              <span className="field__label">{ru.history.opponent}</span>
-              <input className="field__input" {...register('opponent')} />
-            </label>
-            <label className="field">
-              <span className="field__label">{ru.history.from}</span>
-              <input className="field__input" type="date" {...register('from')} />
-            </label>
-            <label className="field">
-              <span className="field__label">{ru.history.to}</span>
-              <input className="field__input" type="date" {...register('to')} />
-            </label>
-            <div className="actions journal-filter__actions">
-              <button className="button button--small" type="submit">
-                {ru.history.apply}
-              </button>
-              <button
-                className="button button--ghost button--small"
-                type="button"
-                onClick={() => {
-                  reset(toFilters({}));
-                  setSearchParams('');
-                }}
-              >
-                {ru.history.reset}
-              </button>
-              <button
-                className="button button--ghost button--small"
-                type="button"
-                onClick={() =>
-                  exportAllPgn(params)
-                    .then((text) => download(text, 'games.pgn'))
-                    .catch(() => setExportError(ru.common.unknownError))
-                }
-              >
-                {ru.history.exportAll}
-              </button>
-            </div>
-          </form>
-        </details>
-
-        <details className="journal-import" ref={importRef}>
-          <summary className="journal-import__toggle">{ru.history.importTitle}</summary>
-          <div className="journal-import__body">
-            <textarea
-              className="field__input journal-import__text"
-              value={pgn}
-              onChange={(event) => setPgn(event.target.value)}
-              placeholder={ru.history.importHint}
-              rows={4}
-            />
-            <input
-              className="field__input"
-              type="file"
-              accept=".pgn,.txt,text/plain"
-              onChange={(event) => {
-                const file = event.target.files?.[0];
-                if (file) void file.text().then(setPgn);
-              }}
-            />
-            <button
-              className="button button--small"
-              type="button"
-              disabled={importing.isPending || !pgn.trim()}
-              onClick={() => importing.mutate(pgn.trim(), { onSuccess: () => setPgn('') })}
-            >
-              {ru.history.import}
-            </button>
-            {importing.data && (
-              <p className="alert alert--success" role="status">
-                {ru.history.importedCount}: {importing.data.imported}
-                {importing.data.errors.length > 0 &&
-                  ` · ${importing.data.errors.map((issue) => `${issue.game}${issue.move ? `:${issue.move}` : ''}`).join(', ')}`}
-              </p>
-            )}
-            {importing.error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
-          </div>
-        </details>
+        <HistoryFilters
+          params={params}
+          onApply={onApply}
+          onClear={onClear}
+          onExportError={setExportError}
+        />
+        <HistoryImport importRef={importRef} />
       </div>
 
-      {chips.length > 0 && (
-        <ul className="journal-chips" aria-label={ru.history.appliedFilters}>
-          {chips.map((chip) => (
-            <li key={chip.key}>
-              <button
-                className="journal-chip"
-                type="button"
-                aria-label={`${ru.history.removeFilter}: ${chip.label}`}
-                onClick={() => removeFilter(chip.key)}
-              >
-                {chip.label}
-                <span aria-hidden="true">×</span>
-              </button>
-            </li>
-          ))}
-          <li>
-            <button className="journal-chip journal-chip--reset" type="button" onClick={() => {
-              reset(toFilters({}));
-              setSearchParams('');
-            }}>
-              {ru.history.resetAll}
-            </button>
-          </li>
-        </ul>
-      )}
+      <AppliedFilters params={params} onApply={onApply} onClear={onClear} />
 
       {exportError && <p className="alert alert--error" role="alert">{exportError}</p>}
-      {isLoading && <p className="page-loader">{ru.common.loading}</p>}
-      {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
-
-      {data && items.length === 0 && !isLoading && (
-        <section className="journal-blank">
-          <h2 className="journal-blank__title">{ru.history.emptyTitle}</h2>
-          <p className="journal-blank__hint">{ru.history.emptyHint}</p>
-          <div className="actions">
-            <Link className="button" to="/room">
-              {ru.history.playGame}
-            </Link>
-            <button
-              className="button button--ghost"
-              type="button"
-              onClick={() => {
-                if (importRef.current) importRef.current.open = true;
-              }}
-            >
-              {ru.history.importTitle}
-            </button>
-          </div>
-        </section>
-      )}
-
-      {data && items.length > 0 && (
-        <div className="journal-games">
-          {groups.map((group) => (
-            <section className="journal-month" key={group.key}>
-              <h2 className="journal-month__label">{group.label}</h2>
-              <div className="journal-month__entries">
-                {group.items.map((game, index) => (
-                  <Link
-                    className={`journal-game journal-game--${game.result}${index === 0 ? ' journal-game--lead' : ''}`}
-                    key={game.id}
-                    to={detailPath(game.id)}
-                  >
-                    <time className="journal-game__date" dateTime={game.startedAt}>
-                      {shortDate(game.startedAt)}
-                    </time>
-                    <span className="journal-game__body">
-                      <span className="journal-game__top">
-                        <strong className="journal-game__opponent">{opponentName(game)}</strong>
-                        <span className={`journal-game__result journal-game__result--${game.result}`}>
-                          {ru.history[game.result]}
-                        </span>
-                      </span>
-                      <span className="journal-game__meta">
-                        {game.myColor === 'w' ? ru.room.white : ru.room.black} ·{' '}
-                        {game.category ? ru.profile[game.category] : '—'} · {game.plies}{' '}
-                        {ru.history.plies}
-                        {game.isImported && (
-                          <span className="journal-game__imported"> · {ru.history.importedNote}</span>
-                        )}
-                      </span>
-                    </span>
-                  </Link>
-                ))}
-              </div>
-            </section>
-          ))}
-          {hasNextPage && (
-            <button
-              className="button button--ghost journal-more"
-              type="button"
-              disabled={isFetchingNextPage}
-              onClick={() => setSearchParams(serializeListParams({ ...params, page: page + 1 }))}
-            >
-              {ru.history.showMore(data.pages[0]?.total ?? 0)}
-            </button>
-          )}
-        </div>
-      )}
+      <HistoryGames list={list} params={params} onPageChange={onPageChange} importRef={importRef} />
     </div>
   );
 }
```

### `apps/client/src/features/history/ui/HistoryPgnActions.tsx` — новый файл

```diff
@@ -0,0 +1,84 @@
+import { type RefObject, useState } from 'react';
+
+import { exportAllPgn, type HistoryListParams } from '@/entities/history';
+import { useImportPgn } from '@/features/history/model/use-history';
+import { ru } from '@/shared/i18n';
+
+function download(text: string, name: string): void {
+  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
+  const anchor = document.createElement('a');
+  anchor.href = url;
+  anchor.download = name;
+  anchor.click();
+  URL.revokeObjectURL(url);
+}
+
+type ExportProps = {
+  params: HistoryListParams;
+  onError: (message: string) => void;
+};
+
+export function PgnExportButton({ params, onError }: ExportProps) {
+  return (
+    <button
+      className="button button--ghost button--small"
+      type="button"
+      onClick={() =>
+        exportAllPgn(params)
+          .then((text) => download(text, 'games.pgn'))
+          .catch(() => onError(ru.common.unknownError))
+      }
+    >
+      {ru.history.exportAll}
+    </button>
+  );
+}
+
+type ImportProps = {
+  importRef: RefObject<HTMLDetailsElement | null>;
+};
+
+export function HistoryImport({ importRef }: ImportProps) {
+  const [pgn, setPgn] = useState('');
+  const importing = useImportPgn();
+
+  return (
+    <details className="journal-import" ref={importRef}>
+      <summary className="journal-import__toggle">{ru.history.importTitle}</summary>
+      <div className="journal-import__body">
+        <textarea
+          className="field__input journal-import__text"
+          value={pgn}
+          onChange={(event) => setPgn(event.target.value)}
+          placeholder={ru.history.importHint}
+          rows={4}
+        />
+        <input
+          className="field__input"
+          type="file"
+          accept=".pgn,.txt,text/plain"
+          onChange={(event) => {
+            const file = event.target.files?.[0];
+            if (file) void file.text().then(setPgn);
+          }}
+        />
+        <button
+          className="button button--small"
+          type="button"
+          disabled={importing.isPending || !pgn.trim()}
+          onClick={() => importing.mutate(pgn.trim(), { onSuccess: () => setPgn('') })}
+        >
+          {ru.history.import}
+        </button>
+        {importing.data && (
+          <p className="alert alert--success" role="status">
+            {ru.history.importedCount}: {importing.data.imported}
+            {importing.data.errors.length > 0 &&
+              ` · ${importing.data.errors.map((issue) => `${issue.game}${issue.move ? `:${issue.move}` : ''}`).join(', ')}`}
+          </p>
+        )}
+        {importing.error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
+      </div>
+    </details>
+  );
+}
```

## 2026-12-09 — Фаза 1: AbortSignal, queryKeys и data-mode

GET-функции entities принимают `signal?: AbortSignal`, query-хуки передают `signal` из TanStack Query. Ключи кэша вынесены в фабрики `entities/<entity>/model/query-keys.ts` и экспортированы через баррели; инвалидация друзей/админки/профиля/уведомлений/истории теперь использует префиксы фабрик (у старого кода инвалидация друзей не совпадала с ключами). Удалён последний `data-mode` с публичного профиля.

Проверки: клиент 23/23, typecheck, сборка (чанк 406 kB), lint. `grep data-mode` и `grep 'queryKey: ['` по `apps/client/src` — пусто.

### `apps/client/src/entities/admin/api/admin.ts` — изменён

```diff
@@ -22,8 +22,11 @@ function query(params: AdminListParams): string {
   return result ? `?${result}` : '';
 }
 
-export function listAdminUsers(params: AdminListParams = {}): Promise<AdminUserPageDto> {
-  return apiRequest<AdminUserPageDto>(`/admin/users${query(params)}`);
+export function listAdminUsers(
+  params: AdminListParams = {},
+  signal?: AbortSignal,
+): Promise<AdminUserPageDto> {
+  return apiRequest<AdminUserPageDto>(`/admin/users${query(params)}`, { signal });
 }
 
 export function blockUser(id: string, reason: string): Promise<void> {
@@ -47,12 +50,12 @@ export function forceLogout(id: string, reason: string): Promise<void> {
   });
 }
 
-export function getAudit(page = 1): Promise<AuditLogDto[]> {
-  return apiRequest<AuditLogDto[]>(`/admin/audit?page=${page}`);
+export function getAudit(page = 1, signal?: AbortSignal): Promise<AuditLogDto[]> {
+  return apiRequest<AuditLogDto[]>(`/admin/audit?page=${page}`, { signal });
 }
 
-export function getSettings(): Promise<AdminSettingsDto> {
-  return apiRequest<AdminSettingsDto>('/admin/settings');
+export function getSettings(signal?: AbortSignal): Promise<AdminSettingsDto> {
+  return apiRequest<AdminSettingsDto>('/admin/settings', { signal });
 }
 
 export function updateSettings(input: Partial<AdminSettingsDto>): Promise<AdminSettingsDto> {
@@ -68,10 +71,13 @@ export interface AdminStatsParams {
   to?: string;
 }
 
-export function getAdminStats(params: AdminStatsParams): Promise<AdminStatsDto> {
+export function getAdminStats(
+  params: AdminStatsParams,
+  signal?: AbortSignal,
+): Promise<AdminStatsDto> {
   const search = new URLSearchParams();
   if (params.days) search.set('days', String(params.days));
   if (params.from) search.set('from', params.from);
   if (params.to) search.set('to', params.to);
-  return apiRequest<AdminStatsDto>(`/admin/stats?${search.toString()}`);
+  return apiRequest<AdminStatsDto>(`/admin/stats?${search.toString()}`, { signal });
 }
```

### `apps/client/src/entities/admin/index.ts` — изменён

```diff
@@ -1 +1,2 @@
 export * from './api/admin';
+export * from './model/query-keys';
```

### `apps/client/src/entities/admin/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,9 @@
+import type { AdminListParams, AdminStatsParams } from '@/entities/admin/api/admin';
+
+export const adminKeys = {
+  all: ['admin'] as const,
+  users: (params: AdminListParams) => ['admin', 'users', params] as const,
+  audit: ['admin', 'audit'] as const,
+  settings: ['admin', 'settings'] as const,
+  stats: (params: AdminStatsParams) => ['admin', 'stats', params] as const,
+} as const;
```

### `apps/client/src/entities/friend/api/friends.ts` — изменён

```diff
@@ -7,16 +7,19 @@ import type {
 
 import { apiRequest } from '@/shared/api';
 
-export function searchFriends(query: string): Promise<FriendListDto> {
-  return apiRequest<FriendListDto>(`/friends/search?q=${encodeURIComponent(query)}`);
+export function searchFriends(query: string, signal?: AbortSignal): Promise<FriendListDto> {
+  return apiRequest<FriendListDto>(`/friends/search?q=${encodeURIComponent(query)}`, { signal });
 }
 
-export function listFriends(): Promise<FriendListDto> {
-  return apiRequest<FriendListDto>('/friends');
+export function listFriends(signal?: AbortSignal): Promise<FriendListDto> {
+  return apiRequest<FriendListDto>('/friends', { signal });
 }
 
-export function listRequests(direction: 'incoming' | 'outgoing'): Promise<FriendRequestDto[]> {
-  return apiRequest<FriendRequestDto[]>(`/friends/requests?direction=${direction}`);
+export function listRequests(
+  direction: 'incoming' | 'outgoing',
+  signal?: AbortSignal,
+): Promise<FriendRequestDto[]> {
+  return apiRequest<FriendRequestDto[]>(`/friends/requests?direction=${direction}`, { signal });
 }
 
 export function sendFriendRequest(userId: string): Promise<FriendRequestDto> {
@@ -42,8 +45,8 @@ export function unblockFriend(id: string): Promise<void> {
   return apiRequest<void>(`/friends/${id}/block`, { method: 'DELETE' });
 }
 
-export function friendGames(id: string): Promise<GameHistoryItemDto[]> {
-  return apiRequest<GameHistoryItemDto[]>(`/friends/${id}/games`);
+export function friendGames(id: string, signal?: AbortSignal): Promise<GameHistoryItemDto[]> {
+  return apiRequest<GameHistoryItemDto[]>(`/friends/${id}/games`, { signal });
 }
 
 export interface CreateInvitationInput {
@@ -63,9 +66,11 @@ export function createInvitation(
 
 export function listInvitations(
   direction: 'incoming' | 'outgoing',
+  signal?: AbortSignal,
 ): Promise<FriendInvitationDto[]> {
   return apiRequest<FriendInvitationDto[]>(
     `/friends/invitations?direction=${direction}`,
+    { signal },
   );
 }
 
```

### `apps/client/src/entities/friend/index.ts` — изменён

```diff
@@ -1 +1,2 @@
 export * from './api/friends';
+export * from './model/query-keys';
```

### `apps/client/src/entities/friend/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,8 @@
+export const friendKeys = {
+  all: ['friend'] as const,
+  list: ['friend', 'list'] as const,
+  requests: (direction: 'incoming' | 'outgoing') => ['friend', 'requests', direction] as const,
+  search: (query: string) => ['friend', 'search', query] as const,
+  games: (id: string) => ['friend', 'games', id] as const,
+  invitations: (direction: 'incoming' | 'outgoing') => ['friend', 'invitations', direction] as const,
+} as const;
```

### `apps/client/src/entities/game/index.ts` — изменён

```diff
@@ -1,4 +1,5 @@
 export * from './model/board-view';
 export * from './model/notation';
 export * from './model/premove';
-export { gameKey, useGame } from './model/use-game';
+export * from './model/query-keys';
+export { useGame } from './model/use-game';
```

### `apps/client/src/entities/game/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,6 @@
+export const gameKeys = {
+  all: ['game'] as const,
+  detail: (id: string) => ['game', id] as const,
+} as const;
+
+export const gameKey = gameKeys.detail;
```

### `apps/client/src/entities/game/model/use-game.ts` — изменён

```diff
@@ -5,10 +5,9 @@ import { useCallback, useEffect, useRef, useState } from 'react';
 import type { Socket } from 'socket.io-client';
 
 import { createGameSocket } from '@/entities/game/api/socket';
+import { gameKeys } from '@/entities/game/model/query-keys';
 import { RttTracker } from '@/entities/game/model/rtt';
 
-export const gameKey = (id: string) => ['game', id] as const;
-
 export function useGame(gameId: string | undefined) {
   const queryClient = useQueryClient();
   const socketRef = useRef<Socket | null>(null);
@@ -43,7 +42,7 @@ export function useGame(gameId: string | undefined) {
       setState(next);
       setConnected(true);
       setError(null);
-      queryClient.setQueryData(gameKey(gameId), next);
+      queryClient.setQueryData(gameKeys.detail(gameId), next);
     };
     const onError = (payload: GameErrorDto) => setError(payload.message);
     const onException = (payload: { message?: string }) =>
```

### `apps/client/src/entities/history/api/history.ts` — изменён

```diff
@@ -25,20 +25,26 @@ function query(params: HistoryListParams): string {
   return result ? `?${result}` : '';
 }
 
-export function getHistory(params: HistoryListParams = {}): Promise<GameHistoryPageDto> {
-  return apiRequest<GameHistoryPageDto>(`/games${query(params)}`);
+export function getHistory(
+  params: HistoryListParams = {},
+  signal?: AbortSignal,
+): Promise<GameHistoryPageDto> {
+  return apiRequest<GameHistoryPageDto>(`/games${query(params)}`, { signal });
 }
 
-export function getGameHistory(id: string): Promise<GameHistoryDetailDto> {
-  return apiRequest<GameHistoryDetailDto>(`/games/${id}`);
+export function getGameHistory(id: string, signal?: AbortSignal): Promise<GameHistoryDetailDto> {
+  return apiRequest<GameHistoryDetailDto>(`/games/${id}`, { signal });
 }
 
 export function exportPgn(id: string): Promise<string> {
   return apiRequestText(`/games/${id}/pgn`);
 }
 
-export function exportAllPgn(params: HistoryListParams = {}): Promise<string> {
-  return apiRequestText(`/games/export${query(params)}`);
+export function exportAllPgn(
+  params: HistoryListParams = {},
+  signal?: AbortSignal,
+): Promise<string> {
+  return apiRequestText(`/games/export${query(params)}`, { signal });
 }
 
 export function importPgn(pgn: string): Promise<GameImportResultDto> {
```

### `apps/client/src/entities/history/index.ts` — изменён

```diff
@@ -1 +1,2 @@
 export * from './api/history';
+export * from './model/query-keys';
```

### `apps/client/src/entities/history/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,11 @@
+import type { HistoryListParams } from '@/entities/history/api/history';
+
+export const historyKeys = {
+  all: ['history'] as const,
+  list: (params: HistoryListParams) => ['history', params] as const,
+  pages: (params: HistoryListParams) => ['history', params, 'pages'] as const,
+  detail: (id: string) => ['game-history', id] as const,
+} as const;
+
+export const historyKey = historyKeys.list;
+export const gameHistoryKey = historyKeys.detail;
```

### `apps/client/src/entities/notification/api/notifications.ts` — изменён

```diff
@@ -6,12 +6,15 @@ import type {
 
 import { apiRequest } from '@/shared/api';
 
-export function getNotifications(page = 1): Promise<NotificationPageDto> {
-  return apiRequest<NotificationPageDto>(`/notifications?page=${page}`);
+export function getNotifications(
+  page = 1,
+  signal?: AbortSignal,
+): Promise<NotificationPageDto> {
+  return apiRequest<NotificationPageDto>(`/notifications?page=${page}`, { signal });
 }
 
-export function getUnreadCount(): Promise<{ count: number }> {
-  return apiRequest<{ count: number }>('/notifications/unread-count');
+export function getUnreadCount(signal?: AbortSignal): Promise<{ count: number }> {
+  return apiRequest<{ count: number }>('/notifications/unread-count', { signal });
 }
 
 export function markRead(id: string): Promise<NotificationDto> {
@@ -26,8 +29,8 @@ export function removeNotification(id: string): Promise<void> {
   return apiRequest<void>(`/notifications/${id}`, { method: 'DELETE' });
 }
 
-export function getNotificationSettings(): Promise<NotificationSettingsDto> {
-  return apiRequest<NotificationSettingsDto>('/notifications/settings');
+export function getNotificationSettings(signal?: AbortSignal): Promise<NotificationSettingsDto> {
+  return apiRequest<NotificationSettingsDto>('/notifications/settings', { signal });
 }
 
 export function updateNotificationSettings(
```

### `apps/client/src/entities/notification/index.ts` — изменён

```diff
@@ -1 +1,2 @@
 export * from './api/notifications';
+export * from './model/query-keys';
```

### `apps/client/src/entities/notification/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,6 @@
+export const notificationKeys = {
+  all: ['notifications'] as const,
+  list: (page: number) => ['notifications', page] as const,
+  unread: ['notifications', 'unread'] as const,
+  settings: ['notifications', 'settings'] as const,
+} as const;
```

### `apps/client/src/entities/profile/api/profile.ts` — изменён

```diff
@@ -2,12 +2,12 @@ import type { CountryDto, ProfileDto, UpdateProfileDto } from '@chess/shared';
 
 import { apiRequest } from '@/shared/api';
 
-export function getMyProfile(): Promise<ProfileDto> {
-  return apiRequest<ProfileDto>('/profile/me');
+export function getMyProfile(signal?: AbortSignal): Promise<ProfileDto> {
+  return apiRequest<ProfileDto>('/profile/me', { signal });
 }
 
-export function getPublicProfile(id: string): Promise<ProfileDto> {
-  return apiRequest<ProfileDto>(`/profiles/${id}`);
+export function getPublicProfile(id: string, signal?: AbortSignal): Promise<ProfileDto> {
+  return apiRequest<ProfileDto>(`/profiles/${id}`, { signal });
 }
 
 export function updateProfile(input: UpdateProfileDto): Promise<ProfileDto> {
@@ -17,6 +17,6 @@ export function updateProfile(input: UpdateProfileDto): Promise<ProfileDto> {
   });
 }
 
-export function getCountries(): Promise<CountryDto[]> {
-  return apiRequest<CountryDto[]>('/countries');
+export function getCountries(signal?: AbortSignal): Promise<CountryDto[]> {
+  return apiRequest<CountryDto[]>('/countries', { signal });
 }
```

### `apps/client/src/entities/profile/index.ts` — изменён

```diff
@@ -1 +1,2 @@
 export * from './api/profile';
+export * from './model/query-keys';
```

### `apps/client/src/entities/profile/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,6 @@
+export const profileKeys = {
+  all: ['profile'] as const,
+  me: ['profile', 'me'] as const,
+  byId: (id: string) => ['profile', id] as const,
+  countries: ['countries'] as const,
+} as const;
```

### `apps/client/src/entities/room/api/rooms.ts` — изменён

```diff
@@ -14,12 +14,12 @@ export function createRoom(dto: CreateRoomDto): Promise<RoomDto> {
   });
 }
 
-export function getRoom(id: string): Promise<RoomDto> {
-  return apiRequest<RoomDto>(`/rooms/${id}`);
+export function getRoom(id: string, signal?: AbortSignal): Promise<RoomDto> {
+  return apiRequest<RoomDto>(`/rooms/${id}`, { signal });
 }
 
-export function getRoomByCode(code: string): Promise<RoomDto> {
-  return apiRequest<RoomDto>(`/rooms/code/${encodeURIComponent(code.trim())}`);
+export function getRoomByCode(code: string, signal?: AbortSignal): Promise<RoomDto> {
+  return apiRequest<RoomDto>(`/rooms/code/${encodeURIComponent(code.trim())}`, { signal });
 }
 
 export function joinRoom(id: string, role: RoomRole): Promise<JoinRoomResult> {
```

### `apps/client/src/entities/room/index.ts` — изменён

```diff
@@ -9,4 +9,5 @@ export {
   leaveRoom,
   requestRematch,
 } from './api/rooms';
-export { roomKey, useRoom } from './model/use-room';
+export * from './model/query-keys';
+export { useRoom } from './model/use-room';
```

### `apps/client/src/entities/room/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,6 @@
+export const roomKeys = {
+  all: ['room'] as const,
+  detail: (id: string) => ['room', id] as const,
+} as const;
+
+export const roomKey = roomKeys.detail;
```

### `apps/client/src/entities/room/model/use-room.ts` — изменён

```diff
@@ -1,13 +1,12 @@
 import { useQuery } from '@tanstack/react-query';
 
 import { getRoom } from '@/entities/room/api/rooms';
-
-export const roomKey = (id: string) => ['room', id] as const;
+import { roomKeys } from '@/entities/room/model/query-keys';
 
 export function useRoom(id: string | undefined) {
   return useQuery({
-    queryKey: roomKey(id ?? ''),
-    queryFn: () => getRoom(id!),
+    queryKey: roomKeys.detail(id ?? ''),
+    queryFn: ({ signal }) => getRoom(id!, signal),
     enabled: Boolean(id),
     refetchInterval: (query) => (query.state.data?.status === 'waiting' ? 2000 : false),
   });
```

### `apps/client/src/entities/user/api/sessions.ts` — изменён

```diff
@@ -2,8 +2,8 @@ import type { SessionsResponseDto } from '@chess/shared';
 
 import { apiRequest } from '@/shared/api';
 
-export async function fetchSessions(): Promise<SessionsResponseDto['sessions']> {
-  const data = await apiRequest<SessionsResponseDto>('/auth/sessions');
+export async function fetchSessions(signal?: AbortSignal): Promise<SessionsResponseDto['sessions']> {
+  const data = await apiRequest<SessionsResponseDto>('/auth/sessions', { signal });
   return data.sessions;
 }
 
```

### `apps/client/src/entities/user/index.ts` — изменён

```diff
@@ -1,4 +1,5 @@
 export * from './api/auth';
 export * from './api/sessions';
+export * from './model/query-keys';
 export * from './model/session-cache';
 export * from './model/use-session';
```

### `apps/client/src/entities/user/model/query-keys.ts` — новый файл

```diff
@@ -0,0 +1,7 @@
+export const sessionKeys = {
+  session: ['session'] as const,
+  sessions: ['sessions'] as const,
+} as const;
+
+export const sessionKey = sessionKeys.session;
+export const sessionsKey = sessionKeys.sessions;
```

### `apps/client/src/entities/user/model/use-session.ts` — изменён

```diff
@@ -1,12 +1,11 @@
 import { useQuery } from '@tanstack/react-query';
 
 import { fetchSession } from '@/entities/user/api/auth';
-
-export const sessionKey = ['session'] as const;
+import { sessionKeys } from '@/entities/user/model/query-keys';
 
 export function useSession() {
   return useQuery({
-    queryKey: sessionKey,
+    queryKey: sessionKeys.session,
     queryFn: fetchSession,
     retry: false,
     staleTime: 5 * 60 * 1000,
```

### `apps/client/src/features/admin/model/use-admin.ts` — изменён

```diff
@@ -2,6 +2,7 @@ import type { AdminSettingsDto } from '@chess/shared';
 import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
 
 import {
+  adminKeys,
   type AdminListParams,
   type AdminStatsParams,
   blockUser,
@@ -15,26 +16,25 @@ import {
 } from '@/entities/admin';
 
 export function useAdminUsers(params: AdminListParams) {
-  return useQuery({ queryKey: ['admin-users', params], queryFn: () => listAdminUsers(params) });
+  return useQuery({ queryKey: adminKeys.users(params), queryFn: ({ signal }) => listAdminUsers(params, signal) });
 }
 
 export function useAudit() {
-  return useQuery({ queryKey: ['admin-audit'], queryFn: () => getAudit() });
+  return useQuery({ queryKey: adminKeys.audit, queryFn: ({ signal }) => getAudit(1, signal) });
 }
 
 export function useSettings() {
-  return useQuery({ queryKey: ['admin-settings'], queryFn: getSettings });
+  return useQuery({ queryKey: adminKeys.settings, queryFn: ({ signal }) => getSettings(signal) });
 }
 
 export function useAdminStats(params: AdminStatsParams = { days: 7 }) {
-  return useQuery({ queryKey: ['admin-stats', params], queryFn: () => getAdminStats(params) });
+  return useQuery({ queryKey: adminKeys.stats(params), queryFn: ({ signal }) => getAdminStats(params, signal) });
 }
 
 export function useAdminActions() {
   const queryClient = useQueryClient();
   const invalidate = () => {
-    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
-    queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
+    queryClient.invalidateQueries({ queryKey: adminKeys.all });
   };
   return {
     block: useMutation({
@@ -51,7 +51,7 @@ export function useAdminActions() {
     }),
     settings: useMutation({
       mutationFn: updateSettings,
-      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
+      onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.settings }),
     }),
   };
 }
```

### `apps/client/src/features/friends/model/use-friends.ts` — изменён

```diff
@@ -7,6 +7,7 @@ import {
   createInvitation,
   type CreateInvitationInput,
   friendGames,
+  friendKeys,
   listFriends,
   listInvitations,
   listRequests,
@@ -17,42 +18,42 @@ import {
 } from '@/entities/friend';
 
 export function useFriends() {
-  return useQuery({ queryKey: ['friends'], queryFn: listFriends });
+  return useQuery({ queryKey: friendKeys.list, queryFn: ({ signal }) => listFriends(signal) });
 }
 
 export function useRequests(direction: 'incoming' | 'outgoing') {
   return useQuery({
-    queryKey: ['friend-requests', direction],
-    queryFn: () => listRequests(direction),
+    queryKey: friendKeys.requests(direction),
+    queryFn: ({ signal }) => listRequests(direction, signal),
   });
 }
 
 export function useFriendSearch(query: string) {
   return useQuery({
-    queryKey: ['friend-search', query],
-    queryFn: () => searchFriends(query),
+    queryKey: friendKeys.search(query),
+    queryFn: ({ signal }) => searchFriends(query, signal),
     enabled: query.length >= 2,
   });
 }
 
 export function useFriendGames(id: string | null) {
   return useQuery({
-    queryKey: ['friend-games', id],
-    queryFn: () => friendGames(id!),
+    queryKey: friendKeys.games(id ?? ''),
+    queryFn: ({ signal }) => friendGames(id!, signal),
     enabled: Boolean(id),
   });
 }
 
 export function useInvitations(direction: 'incoming' | 'outgoing') {
   return useQuery({
-    queryKey: ['friend-invitations', direction],
-    queryFn: () => listInvitations(direction),
+    queryKey: friendKeys.invitations(direction),
+    queryFn: ({ signal }) => listInvitations(direction, signal),
   });
 }
 
 export function useInvitationActions() {
   const queryClient = useQueryClient();
-  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['friend'] });
+  const invalidate = () => queryClient.invalidateQueries({ queryKey: friendKeys.all });
   return {
     send: useMutation({ mutationFn: createInvitation, onSuccess: invalidate }),
     answer: useMutation({
@@ -72,7 +73,7 @@ export type { CreateInvitationInput };
 
 export function useFriendActions() {
   const queryClient = useQueryClient();
-  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['friend'] });
+  const invalidate = () => queryClient.invalidateQueries({ queryKey: friendKeys.all });
   const invalidateRequests = invalidate;
 
   return {
```

### `apps/client/src/features/history/model/use-history.ts` — изменён

```diff
@@ -3,24 +3,22 @@ import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tansta
 import {
   getGameHistory,
   getHistory,
+  historyKeys,
   type HistoryListParams,
   importPgn,
 } from '@/entities/history';
 
-export const historyKey = (params: HistoryListParams) => ['history', params] as const;
-export const gameHistoryKey = (id: string) => ['game-history', id] as const;
-
 export function useHistory(params: HistoryListParams) {
   return useQuery({
-    queryKey: historyKey(params),
-    queryFn: () => getHistory(params),
+    queryKey: historyKeys.list(params),
+    queryFn: ({ signal }) => getHistory(params, signal),
   });
 }
 
 export function useHistoryPages(params: HistoryListParams) {
   return useInfiniteQuery({
-    queryKey: [...historyKey(params), 'pages'],
-    queryFn: ({ pageParam }) => getHistory({ ...params, page: pageParam }),
+    queryKey: historyKeys.pages(params),
+    queryFn: ({ pageParam, signal }) => getHistory({ ...params, page: pageParam }, signal),
     initialPageParam: 1,
     getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
   });
@@ -28,8 +26,8 @@ export function useHistoryPages(params: HistoryListParams) {
 
 export function useGameHistory(id: string) {
   return useQuery({
-    queryKey: gameHistoryKey(id),
-    queryFn: () => getGameHistory(id),
+    queryKey: historyKeys.detail(id),
+    queryFn: ({ signal }) => getGameHistory(id, signal),
     enabled: Boolean(id),
   });
 }
@@ -38,6 +36,6 @@ export function useImportPgn() {
   const queryClient = useQueryClient();
   return useMutation({
     mutationFn: importPgn,
-    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['history'] }),
+    onSuccess: () => queryClient.invalidateQueries({ queryKey: historyKeys.all }),
   });
 }
```

### `apps/client/src/features/join-room/model/use-join-room.ts` — изменён

```diff
@@ -8,7 +8,7 @@ export function useJoinRoom() {
   const navigate = useNavigate();
 
   return useMutation({
-    mutationFn: getRoomByCode,
+    mutationFn: (code: string) => getRoomByCode(code),
     onSuccess: (room) => {
       queryClient.setQueryData(roomKey(room.id), room);
       void navigate(`/room/${room.id}`);
```

### `apps/client/src/features/notifications/model/use-notifications.ts` — изменён

```diff
@@ -6,6 +6,7 @@ import {
   getUnreadCount,
   markAllRead,
   markRead,
+  notificationKeys,
   removeNotification,
   updateNotificationSettings,
 } from '@/entities/notification';
@@ -14,30 +15,30 @@ const REFRESH_MS = 15_000;
 
 export function useNotifications(page = 1) {
   return useQuery({
-    queryKey: ['notifications', page],
-    queryFn: () => getNotifications(page),
+    queryKey: notificationKeys.list(page),
+    queryFn: ({ signal }) => getNotifications(page, signal),
     refetchInterval: REFRESH_MS,
   });
 }
 
 export function useUnreadCount() {
   return useQuery({
-    queryKey: ['notifications', 'unread'],
-    queryFn: getUnreadCount,
+    queryKey: notificationKeys.unread,
+    queryFn: ({ signal }) => getUnreadCount(signal),
     refetchInterval: REFRESH_MS,
   });
 }
 
 export function useNotificationSettings() {
   return useQuery({
-    queryKey: ['notifications', 'settings'],
-    queryFn: getNotificationSettings,
+    queryKey: notificationKeys.settings,
+    queryFn: ({ signal }) => getNotificationSettings(signal),
   });
 }
 
 export function useNotificationActions() {
   const queryClient = useQueryClient();
-  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
+  const invalidate = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
 
   return {
     read: useMutation({ mutationFn: markRead, onSuccess: invalidate }),
```

### `apps/client/src/features/profile/model/use-profile.ts` — изменён

```diff
@@ -5,31 +5,32 @@ import {
   getCountries,
   getMyProfile,
   getPublicProfile,
+  profileKeys,
   updateProfile,
 } from '@/entities/profile';
 import { clearSessionCache, deleteAccount } from '@/entities/user';
 
 export function useMyProfile() {
-  return useQuery({ queryKey: ['profile', 'me'], queryFn: getMyProfile });
+  return useQuery({ queryKey: profileKeys.me, queryFn: ({ signal }) => getMyProfile(signal) });
 }
 
 export function usePublicProfile(id: string) {
   return useQuery({
-    queryKey: ['profile', id],
-    queryFn: () => getPublicProfile(id),
+    queryKey: profileKeys.byId(id),
+    queryFn: ({ signal }) => getPublicProfile(id, signal),
     enabled: Boolean(id),
   });
 }
 
 export function useCountries() {
-  return useQuery({ queryKey: ['countries'], queryFn: getCountries });
+  return useQuery({ queryKey: profileKeys.countries, queryFn: ({ signal }) => getCountries(signal) });
 }
 
 export function useUpdateProfile() {
   const queryClient = useQueryClient();
   return useMutation({
     mutationFn: updateProfile,
-    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
+    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
   });
 }
 
```

### `apps/client/src/features/sessions/model/use-sessions.ts` — изменён

```diff
@@ -1,13 +1,11 @@
 import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
 
-import { fetchSessions, revokeSession } from '@/entities/user';
-
-export const sessionsKey = ['sessions'] as const;
+import { fetchSessions, revokeSession, sessionKeys } from '@/entities/user';
 
 export function useSessions() {
   return useQuery({
-    queryKey: sessionsKey,
-    queryFn: fetchSessions,
+    queryKey: sessionKeys.sessions,
+    queryFn: ({ signal }) => fetchSessions(signal),
   });
 }
 
@@ -16,6 +14,6 @@ export function useRevokeSession() {
 
   return useMutation({
     mutationFn: revokeSession,
-    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionsKey }),
+    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionKeys.sessions }),
   });
 }
```

### `apps/client/src/pages/profile-public/ui/PublicProfilePage.tsx` — изменён

```diff
@@ -6,7 +6,7 @@ import { ru } from '@/shared/i18n';
 export function PublicProfilePage() {
   const { id = '' } = useParams();
   return (
-    <div className="page page--wide profile-canvas" data-mode="sheet">
+    <div className="page page--wide profile-canvas">
       <Link className="profile-back" to="/friends">
         ← {ru.nav.friends}
       </Link>
```

## 2026-12-09 — Изоляция часов от доски (perf guard)

Таймер 200 мс и расчёт оставшегося времени вынесены из `GameView` в отдельный компонент `Clock`; теперь тик ререндерит только часы, доска и панель ходов не перерисовываются. Логика привязки к `serverTime` и RTT сохранена. Поправлен порядок импортов в роутере.

Проверки: клиент 23/23, typecheck, сборка (максимальный чанк 406 kB < 500 kB), lint — зелёные.

### `apps/client/src/app/router.tsx` — изменён

```diff
@@ -1,4 +1,4 @@
-import { lazy, Suspense, type ReactNode } from 'react';
+import { lazy, type ReactNode,Suspense } from 'react';
 import { createBrowserRouter, Navigate } from 'react-router-dom';
 
 import { RequireSession } from '@/app/guards/RequireSession';
```

### `apps/client/src/features/game/ui/Clock.tsx` — новый файл

```diff
@@ -0,0 +1,60 @@
+import type { Color, GameStateDto } from '@chess/shared';
+import { useEffect, useRef, useState } from 'react';
+
+import { formatClock, remainingMs } from '@/entities/game';
+import { ru } from '@/shared/i18n';
+
+interface ClockProps {
+  state: GameStateDto;
+  color: Color;
+  myColor: Color | null;
+  connected: boolean;
+  heldNeedsAction: boolean;
+  getRttMs: () => number;
+}
+
+export function Clock({
+  state,
+  color,
+  myColor,
+  connected,
+  heldNeedsAction,
+  getRttMs,
+}: ClockProps) {
+  const [now, setNow] = useState(() => Date.now());
+  const anchor = useRef({
+    serverTime: state.serverTime,
+    localAt: Date.now(),
+    rttMs: getRttMs(),
+  });
+  if (anchor.current.serverTime !== state.serverTime) {
+    anchor.current = {
+      serverTime: state.serverTime,
+      localAt: Date.now(),
+      rttMs: getRttMs(),
+    };
+  }
+
+  useEffect(() => {
+    const timer = window.setInterval(() => setNow(Date.now()), 200);
+    return () => window.clearInterval(timer);
+  }, []);
+
+  const time = remainingMs(state, color, now, anchor.current);
+  const low = time !== undefined && time < 30_000;
+  const active =
+    state.turn === color && state.status === 'in_progress' && connected && !heldNeedsAction;
+
+  return (
+    <div
+      className={`clock clock--${color}${active ? ' clock--active' : ''}${low ? ' clock--low' : ''}`}
+    >
+      <span className="clock__swatch" aria-hidden="true" />
+      <span className="clock__name">
+        {color === myColor ? ru.game.you : color === 'w' ? ru.room.white : ru.room.black}
+        {low && <span className="clock__flag">{ru.game.lowTime}</span>}
+      </span>
+      <span className="clock__time">{formatClock(time)}</span>
+    </div>
+  );
+}
```

### `apps/client/src/features/game/ui/GameView.tsx` — изменён

```diff
@@ -3,7 +3,6 @@ import { WS_EVENTS } from '@chess/shared';
 import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
 
 import {
-  formatClock,
   formatMove,
   isLegalMove,
   kingSquare,
@@ -14,7 +13,6 @@ import {
   type Premove,
   premoveTargets,
   type PromotionPiece,
-  remainingMs,
 } from '@/entities/game';
 import { usePremove } from '@/features/game/model/use-premove';
 import { getLocale, ru } from '@/shared/i18n';
@@ -22,6 +20,7 @@ import { playSound, unlockSound } from '@/shared/lib/sound';
 import { Piece } from '@/shared/ui';
 
 import { Board } from './Board';
+import { Clock } from './Clock';
 
 type Promotion = { from: Square; to: Square; planned: boolean };
 
@@ -59,29 +58,11 @@ export function GameView({
   const [notation, setNotation] = useState<Notation>('san');
   const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | null>(null);
   const russian = getLocale() === 'ru';
-  const [now, setNow] = useState(() => Date.now());
   const soundRef = useRef({
     gameId: state.id,
     moveCount: state.moves.length,
     check: state.isCheck,
   });
-  const clockRef = useRef({
-    serverTime: state.serverTime,
-    localAt: Date.now(),
-    rttMs: getRttMs(),
-  });
-  if (clockRef.current.serverTime !== state.serverTime) {
-    clockRef.current = {
-      serverTime: state.serverTime,
-      localAt: Date.now(),
-      rttMs: getRttMs(),
-    };
-  }
-
-  useEffect(() => {
-    const timer = window.setInterval(() => setNow(Date.now()), 200);
-    return () => window.clearInterval(timer);
-  }, []);
 
   useEffect(() => {
     if (!illegal) return;
@@ -244,38 +225,12 @@ export function GameView({
           : myColor === state.turn
             ? ru.game.statusYourTurn
             : ru.game.statusOpponentTurn;
-  const clockMs = (color: Color) => remainingMs(state, color, now, clockRef.current);
   const heldNeedsAction = drawByThem || takebackByThem || Boolean(confirmAction);
   const heldTone = heldNeedsAction ? 'active' : state.status === 'finished' ? 'done' : 'idle';
   const effectiveStatusTone = state.status === 'finished' ? 'done' : 'idle';
   const topColor: Color = myColor === 'b' ? 'w' : 'b';
   const bottomColor: Color = topColor === 'w' ? 'b' : 'w';
 
-  const renderClock = (color: Color) => {
-    const time = clockMs(color);
-    const active =
-      state.turn === color &&
-      state.status === 'in_progress' &&
-      connected &&
-      !heldNeedsAction;
-    return (
-      <div
-        className={`clock clock--${color}${active ? ' clock--active' : ''}${
-          time !== undefined && time < 30_000 ? ' clock--low' : ''
-        }`}
-      >
-        <span className="clock__swatch" aria-hidden="true" />
-        <span className="clock__name">
-          {color === myColor ? ru.game.you : color === 'w' ? ru.room.white : ru.room.black}
-          {time !== undefined && time < 30_000 && (
-            <span className="clock__flag">{ru.game.lowTime}</span>
-          )}
-        </span>
-        <span className="clock__time">{formatClock(time)}</span>
-      </div>
-    );
-  };
-
   return (
     <>
       {error && (
@@ -301,7 +256,16 @@ export function GameView({
             )}
           </p>
 
-          <div className="board-clock board-clock--top">{renderClock(topColor)}</div>
+          <div className="board-clock board-clock--top">
+            <Clock
+              state={state}
+              color={topColor}
+              myColor={myColor}
+              connected={connected}
+              heldNeedsAction={heldNeedsAction}
+              getRttMs={getRttMs}
+            />
+          </div>
 
           <div className="board-stage">
             <Board
@@ -347,7 +311,16 @@ export function GameView({
             )}
           </div>
 
-          <div className="board-clock board-clock--bottom">{renderClock(bottomColor)}</div>
+          <div className="board-clock board-clock--bottom">
+            <Clock
+              state={state}
+              color={bottomColor}
+              myColor={myColor}
+              connected={connected}
+              heldNeedsAction={heldNeedsAction}
+              getRttMs={getRttMs}
+            />
+          </div>
 
           <div className="board-tools">
             <button
```

## 2026-12-07 — Синхронизация DESIGN.md и скиллов фронтенда

`DESIGN.md` приведён к реальным токенам `apps/client/src/index.css`: dark-first (`--bg: #161512`), светлая тема через `data-theme="light"`, палитра 60-30-10, правило границы доски, табулярные цифры, CSS Modules, трек «Клубный стол» убран. Синхронизирован сайдкар `.impeccable/design.json` и surface brief.

Скиллы frontend-fsd, react-component-craft, ui-system-and-a11y и frontend-perf-guard теперь ссылаются на `DESIGN.md` как источник дизайн-системы; дублирующие правила из `frontend-fsd` удалены.

Проверки: `python3 -m json.tool .impeccable/design.json`, `impeccable context` показывает новые токены и North Star.

### `.impeccable/design.json` — изменён

```diff
@@ -1,50 +1,50 @@
 {
   "schemaVersion": 2,
-  "generatedAt": "2026-11-28T00:00:00.000Z",
+  "generatedAt": "2026-12-07T00:00:00.000Z",
   "title": "Design System: Chess Application",
   "extensions": {
     "colorMeta": {
       "primary": {
         "role": "primary",
-        "displayName": "Club Green",
-        "canonical": "#205b49",
-        "tonalRamp": ["#0d2b22", "#123b2f", "#194b3c", "#205b49", "#2e745e", "#4a8f78", "#8ab6a5", "#d6e8e0"]
+        "displayName": "Green Focus",
+        "canonical": "#3fa36c",
+        "tonalRamp": ["#0e2418", "#153a26", "#1f5638", "#3fa36c", "#62bd8b", "#8ad4a8", "#b9e7cb", "#e4f5ea"]
       },
       "accent": {
         "role": "secondary",
         "displayName": "Brass",
-        "canonical": "#a97b3c",
-        "tonalRamp": ["#3d2b13", "#573c1b", "#775524", "#a97b3c", "#c19555", "#d6ac75", "#e6cba4", "#f6e8d2"]
+        "canonical": "#d4a359",
+        "tonalRamp": ["#35290f", "#513c16", "#785924", "#d4a359", "#e0b87c", "#ecd0a3", "#f4e2c6", "#fbf3e5"]
       },
       "surface": {
         "role": "neutral",
-        "displayName": "Paper",
-        "canonical": "#fbf8f0",
-        "tonalRamp": ["#2c2d27", "#48483e", "#6d6b5d", "#9c9786", "#c9c1af", "#e3d9c4", "#f3ecdd", "#fbf8f0"]
+        "displayName": "Graphite",
+        "canonical": "#201e1a",
+        "tonalRamp": ["#0d0c0a", "#141310", "#1a1916", "#201e1a", "#2a2722", "#35312a", "#454037", "#5a554a"]
       },
       "board-dark": {
         "role": "neutral",
-        "displayName": "Baize",
-        "canonical": "#4c7b60",
-        "tonalRamp": ["#15251b", "#20392a", "#2d523c", "#4c7b60", "#67957a", "#8bb29b", "#b7d0bf", "#e0ebe2"]
+        "displayName": "Board Green",
+        "canonical": "#769656",
+        "tonalRamp": ["#243a1c", "#345229", "#456c36", "#769656", "#8fae6e", "#a9c68c", "#c9dcb3", "#e5efd9"]
       },
       "danger": {
         "role": "error",
-        "displayName": "Red Chalk",
-        "canonical": "#a13a2f",
-        "tonalRamp": ["#3a1411", "#5a1e19", "#7d2b23", "#a13a2f", "#bd574b", "#d48276", "#e9b5ad", "#f8ded9"]
+        "displayName": "Coral",
+        "canonical": "#e06c5f",
+        "tonalRamp": ["#3a1715", "#5a2320", "#85362f", "#e06c5f", "#ea8c82", "#f2b0a8", "#f8d0cb", "#fde9e6"]
       }
     },
     "typographyMeta": {
       "body": { "displayName": "Body", "purpose": "Forms, labels, prose and move list." },
-      "clock": { "displayName": "Clock", "purpose": "Timers and room codes; tabular numerals." }
+      "clock": { "displayName": "Clock", "purpose": "Timers, room codes and move numbers; tabular numerals." }
     },
     "shadows": [
-      { "name": "card", "value": "0 14px 30px rgba(52, 41, 23, 0.16)", "purpose": "Room card and auth card ambient depth." },
-      { "name": "card-dark", "value": "0 14px 32px rgba(0, 0, 0, 0.4)", "purpose": "Same role in the dark theme." }
+      { "name": "card", "value": "0 12px 28px rgba(0, 0, 0, 0.35)", "purpose": "Dark-theme card depth." },
+      { "name": "card-light", "value": "0 10px 24px rgba(18, 18, 16, 0.08)", "purpose": "Light-theme card depth." }
     ],
     "motion": [
-      { "name": "deal", "value": "transform 220ms cubic-bezier(0.2, 0.9, 0.25, 1)", "purpose": "The single authored moment: room card becomes the game panel." }
+      { "name": "deal", "value": "transform 220ms ease-out", "purpose": "The single authored moment: room card becomes the game panel." }
     ],
     "breakpoints": [
       { "name": "board-stack", "value": "900px" },
@@ -57,9 +57,9 @@
       "name": "Primary Button",
       "kind": "button",
       "refersTo": "button-primary",
-      "description": "Main action: create room, accept draw, make the decisive choice.",
+      "description": "Main action: play, create room, sign in.",
       "html": "<button class=\"ds-btn-primary\">Создать комнату</button>",
-      "css": ".ds-btn-primary { background: var(--primary, #205b49); color: var(--primary-text, #f8f4e8); padding: 11px 16px; border: 1px solid var(--primary, #205b49); border-radius: 10px; font: 600 1rem/1.5 inherit; cursor: pointer; } .ds-btn-primary:hover { filter: brightness(1.08); } .ds-btn-primary:focus-visible { outline: 2px solid var(--accent, #a97b3c); outline-offset: 2px; } .ds-btn-primary:disabled { opacity: 0.55; cursor: default; }"
+      "css": ".ds-btn-primary { background: var(--primary, #3fa36c); color: var(--primary-text, #0d1611); padding: 11px 16px; border: 1px solid var(--primary, #3fa36c); border-radius: 10px; font: 600 1rem/1.5 inherit; cursor: pointer; } .ds-btn-primary:hover { filter: brightness(1.08); } .ds-btn-primary:focus-visible { outline: 2px solid var(--accent, #d4a359); outline-offset: 2px; } .ds-btn-primary:disabled { opacity: 0.55; cursor: default; }"
     },
     {
       "name": "Ghost Button",
@@ -67,22 +67,22 @@
       "refersTo": "button-ghost",
       "description": "Secondary action that never competes with the primary one.",
       "html": "<button class=\"ds-btn-ghost\">Отклонить</button>",
-      "css": ".ds-btn-ghost { background: transparent; color: var(--text, #232920); padding: 11px 16px; border: 1px solid var(--border, #cfc3ab); border-radius: 10px; font: 600 1rem/1.5 inherit; cursor: pointer; } .ds-btn-ghost:hover { filter: brightness(1.08); } .ds-btn-ghost:focus-visible { outline: 2px solid var(--accent, #a97b3c); outline-offset: 2px; }"
+      "css": ".ds-btn-ghost { background: transparent; color: var(--text, #f0efea); padding: 11px 16px; border: 1px solid var(--border, rgba(255, 255, 255, 0.09)); border-radius: 10px; font: 600 1rem/1.5 inherit; cursor: pointer; } .ds-btn-ghost:hover { filter: brightness(1.08); } .ds-btn-ghost:focus-visible { outline: 2px solid var(--accent, #d4a359); outline-offset: 2px; }"
     },
     {
       "name": "Danger Button",
       "kind": "button",
       "refersTo": "button-danger",
-      "description": "Resignation and other irreversible actions.",
+      "description": "Resignation, block and other irreversible actions.",
       "html": "<button class=\"ds-btn-danger\">Сдаться</button>",
-      "css": ".ds-btn-danger { background: var(--danger, #a13a2f); color: var(--surface, #fbf8f0); padding: 11px 16px; border: 1px solid var(--danger, #a13a2f); border-radius: 10px; font: 600 1rem/1.5 inherit; cursor: pointer; } .ds-btn-danger:hover { filter: brightness(1.08); } .ds-btn-danger:focus-visible { outline: 2px solid var(--accent, #a97b3c); outline-offset: 2px; }"
+      "css": ".ds-btn-danger { background: var(--danger, #e06c5f); color: var(--surface, #201e1a); padding: 11px 16px; border: 1px solid var(--danger, #e06c5f); border-radius: 10px; font: 600 1rem/1.5 inherit; cursor: pointer; } .ds-btn-danger:hover { filter: brightness(1.08); } .ds-btn-danger:focus-visible { outline: 2px solid var(--accent, #d4a359); outline-offset: 2px; }"
     },
     {
       "name": "Text Field",
       "kind": "input",
-      "description": "Paper field with a brass focus ring and red error state.",
+      "description": "Neutral field with an accent focus ring and danger error state.",
       "html": "<label class=\"ds-field\"><span>Код комнаты</span><input class=\"ds-field__input\" type=\"text\" /></label>",
-      "css": ".ds-field { display: grid; gap: 6px; font-size: 0.875rem; color: var(--muted, #626954); } .ds-field__input { width: 100%; padding: 10px 12px; font: 1rem/1.5 inherit; color: var(--text, #232920); background: var(--surface, #fbf8f0); border: 1px solid var(--border, #cfc3ab); border-radius: 10px; caret-color: var(--primary, #205b49); } .ds-field__input:hover { border-color: var(--accent, #a97b3c); } .ds-field__input:focus-visible { outline: 2px solid var(--accent, #a97b3c); outline-offset: 1px; } .ds-field__input:invalid { border-color: var(--danger, #a13a2f); }"
+      "css": ".ds-field { display: grid; gap: 6px; font-size: 0.875rem; color: var(--muted, #9c9a92); } .ds-field__input { width: 100%; padding: 10px 12px; font: 1rem/1.5 inherit; font-variant-numeric: tabular-nums; color: var(--text, #f0efea); background: var(--surface, #201e1a); border: 1px solid var(--border, rgba(255, 255, 255, 0.09)); border-radius: 10px; caret-color: var(--primary, #3fa36c); } .ds-field__input:hover { border-color: var(--accent, #d4a359); } .ds-field__input:focus-visible { outline: 2px solid var(--accent, #d4a359); outline-offset: 1px; } .ds-field__input:invalid { border-color: var(--danger, #e06c5f); }"
     },
     {
       "name": "Match Card",
@@ -90,15 +90,15 @@
       "refersTo": "card",
       "description": "The single surface that holds the room and then the game.",
       "html": "<section class=\"ds-match-card\"><h2>Комната</h2></section>",
-      "css": ".ds-match-card { display: grid; gap: 16px; padding: 24px; background: var(--surface, #fbf8f0); border: 1px solid var(--border, #cfc3ab); border-radius: 16px; box-shadow: 0 14px 30px rgba(52, 41, 23, 0.16); }"
+      "css": ".ds-match-card { display: grid; gap: 16px; padding: 24px; background: var(--surface, #201e1a); border: 1px solid var(--border, rgba(255, 255, 255, 0.09)); border-radius: 16px; box-shadow: var(--shadow, 0 12px 28px rgba(0, 0, 0, 0.35)); }"
     },
     {
       "name": "Board Square",
       "kind": "custom",
       "refersTo": "board",
-      "description": "Baize or paper square; brass marks selection and the last move.",
+      "description": "Board squares only; accent marks selection, target and last move.",
       "html": "<button class=\"ds-square ds-square--dark\"><span class=\"ds-piece\">♞</span></button>",
-      "css": ".ds-square { position: relative; display: grid; place-items: center; padding: 0; border: 0; aspect-ratio: 1; font: inherit; cursor: pointer; } .ds-square--light { background: var(--board-light, #e9ddc2); } .ds-square--dark { background: var(--board-dark, #4c7b60); } .ds-square--selected { box-shadow: inset 0 0 0 4px var(--accent, #a97b3c); } .ds-square--target::after { content: ''; width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--accent, #a97b3c); } .ds-square:focus-visible { outline: 2px solid var(--accent, #a97b3c); outline-offset: -2px; } .ds-piece { font-family: 'Segoe UI Symbol', Georgia, serif; font-size: 46px; line-height: 1; }"
+      "css": ".ds-square { position: relative; display: grid; place-items: center; padding: 0; border: 0; aspect-ratio: 1; font: inherit; cursor: pointer; } .ds-square--light { background: var(--board-light, #eeeed2); } .ds-square--dark { background: var(--board-dark, #769656); } .ds-square--selected { box-shadow: inset 0 0 0 4px var(--accent, #d4a359); } .ds-square--target::after { content: ''; width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--accent, #d4a359); } .ds-square:focus-visible { outline: 2px solid var(--accent, #d4a359); outline-offset: -2px; } .ds-piece { font-family: 'Segoe UI Symbol', Georgia, serif; font-size: 46px; line-height: 1; }"
     },
     {
       "name": "Held Notice",
@@ -106,30 +106,31 @@
       "refersTo": "notice-held",
       "description": "An unanswered draw or takeback request stays visible until answered.",
       "html": "<p class=\"ds-notice-held\">Соперник предлагает ничью</p>",
-      "css": ".ds-notice-held { padding: 12px; font-size: 0.9rem; color: var(--text, #232920); background: var(--accent-soft, #f2e5c8); border: 1px solid var(--accent, #a97b3c); border-radius: 10px; }"
+      "css": ".ds-notice-held { padding: 12px; font-size: 0.9rem; color: var(--text, #f0efea); background: var(--accent-soft, rgba(212, 163, 89, 0.16)); border: 1px solid var(--accent, #d4a359); border-radius: 10px; }"
     }
   ],
   "narrative": {
-    "northStar": "Клубный стол",
-    "overview": "Интерфейс — не витрина и не спортивный терминал, а стол в шахматном клубе: тёплая бумага, зелёное сукно под фигурами, деревянная рамка и латунные метки. Комната и живая партия занимают одно и то же место.",
+    "northStar": "Тёмный минимализм (dark-first)",
+    "overview": "Тихая рабочая поверхность: тёмный фон и нейтральные карточки, доска с зелёными полями и точечные акценты на действиях и состояниях. Светлая тема включается через data-theme=\"light\", data-mode не используется.",
     "keyCharacteristics": [
-      "Сукно — только фон доски; интерфейс остаётся бумажным.",
-      "Латунь обозначает состояние и активный выбор.",
-      "Цифры времени и кода комнаты — табулярные."
+      "60% фон, 30% поверхности, 10% акценты — только в точках фокуса.",
+      "Акцент обозначает состояние и активный выбор, а не украшение.",
+      "Часы, коды и таблицы используют табулярные цифры."
     ],
     "rules": [
-      { "name": "The Suicide-Free Surface Rule", "body": "Текстура сукна и дерева не выходит за пределы доски.", "section": "colors" },
+      { "name": "The Board Boundary Rule", "body": "Цвета доски не выходят за пределы доски: интерфейс остаётся нейтральным.", "section": "colors" },
       { "name": "The Tabular Rule", "body": "Всё, что меняется во времени, использует табулярные цифры.", "section": "typography" }
     ],
     "dos": [
-      "Do держать сукно и дерево только на доске.",
-      "Do подсвечивать состояние латунью до ответа игрока.",
-      "Do показывать часы и код табулярными цифрами."
+      "Do держать акценты точечными и сохранять состояние до ответа игрока.",
+      "Do показывать часы, коды и таблицы табулярными цифрами.",
+      "Do брать значения из :root и DESIGN.md."
     ],
     "donts": [
       "Don't использовать градиентный текст, свечение и вложенные карточки.",
-      "Don't превращать текстуры доски в фон интерфейса.",
-      "Don't ставить серый текст на цветном фоне."
+      "Don't выносить цвета доски в фон интерфейса или добавлять декоративные анимации.",
+      "Don't хардкодить пользовательские строки и значения токенов.",
+      "Don't заводить data-mode."
     ],
     "notCanonized": "Шахматные фигуры — системные Unicode-глифы как содержимое доски, а не иконки интерфейса; это известный компромисс, а не правило для будущих экранов."
   }
```

### `.opencode/skills/frontend-fsd/SKILL.md` — изменён

```diff
@@ -106,16 +106,12 @@ Access-токен слать в `Authorization`. Refresh остаётся cookie
 
 ## Стили
 
-Локальные стили новых слайсов и страниц — в `*.module.css` рядом с компонентом (`ui/<Name>.module.css`). Глобальные `:root`-токены, reset и базовые примитивы (`.button`, `.field__input`, `.alert`, `.badge`) остаются в `index.css`; старые глобальные классы переносим в модули только при переписывании компонента.
+Локальные стили новых слайсов и страниц — в `*.module.css` рядом с компонентом (`ui/<Name>.module.css`). Глобальные `:root`-токены, reset и базовые примитивы (`.button`, `.field__input`, `.alert`, `.badge`) остаются в `index.css`. Источник палитры и типографики — `DESIGN.md`; значения токенов в компонентах не дублируются. Старые глобальные классы переносим в модули только при переписывании компонента.
 
 ## Чистота кода и UI/UX
 
-- **Размер компонента**: если компонент превышает ~180–200 строк или содержит несколько независимых зон, дроби его на подкомпоненты (`ui/`) и хуки (`model/`) внутри того же слайса.
-- **Единая дизайн-система**: все страницы используют общие `:root`-токены (`--bg`, `--surface`, `--border`, `--primary`) по правилу 60-30-10 и `tabular-nums` для часов, кодов и таблиц; `data-mode` не заводить.
-- **Интерактивные паттерны**: выпадающие меню и поповеры закрываются по клику вне и `Escape` (`aria-expanded`), а панели подтверждения показываются только по тригеру.
-- **Строгий i18n**: никаких захардкоженных пользовательских строк — все тексты, ошибки и плейсхолдеры берутся из `shared/i18n`.
-- **Состояния данных**: каждый блок с запросом явно обрабатывает `loading`, `error` (с повтором) и `empty`.
-- **Переиспользуемые UI-хуки**: общую логику (например, закрытие по клику вне и `Escape`) выносить в `shared/lib` (`useDismissable`), не дублировать в компонентах.
-- **Разделение `ui/` и `model/`**: таймеры, эффекты и сложные формы выносить в `model/use-*.ts`, оставляя в `ui/` только рендер.
-- **Фабрика `queryKeys`**: ключи TanStack Query хранить в одном месте в `entities/<entity>/model/`, а не строками по разным файлам.
-- **Плоский JSX**: избегать вложенных тернарников в разметке — использовать ранние возвраты или короткие хелперы.
+Следуй `DESIGN.md` и трём соседним скиллам, не дублируя их правила здесь:
+
+- `react-component-craft` — декомпозиция, переиспользование, i18n, состояния `loading`/`error`/`empty`.
+- `ui-system-and-a11y` — 60-30-10, CSS Modules, `tabular-nums`, доступные меню и статусы.
+- `frontend-perf-guard` — чанки, изоляция таймеров, мемоизация, дебаунс.
```

### `.opencode/skills/frontend-perf-guard/SKILL.md` — изменён

```diff
@@ -8,6 +8,8 @@ description: >-
 
 # Frontend Performance Guard
 
+Не меняй токены и компоненты из `DESIGN.md` ради скорости: оптимизация не должна ломать дизайн-систему.
+
 1. **Code Splitting**: новые страницы и тяжёлые модули в `app/router.tsx` подключаются через `React.lazy` + `Suspense`, чтобы стартовый JS-чанк не превышал 500 kB.
 2. **Изоляция частых обновлений**: тикающие таймеры (часы партии `200ms`) и анимации живут в отдельном компоненте, не вызывая ререндер доски (`Board`) или больших таблиц.
 3. **Мемоизация по делу**: тяжёлые повторяющиеся элементы (клетки доски, строки больших таблиц) оборачиваются в `React.memo` при наличии частых обновлений родителя.
```

### `.opencode/skills/react-component-craft/SKILL.md` — изменён

```diff
@@ -9,6 +9,8 @@ description: >-
 
 # React Component Craft
 
+Источник дизайн-системы — `DESIGN.md`; стили и доступность — в `ui-system-and-a11y`, производительность — в `frontend-perf-guard`.
+
 1. **Декомпозиция до начала кода**: перед написанием компонента сразу проектируй дерево подкомпонентов (`ui/`) и хуков (`model/use-*.ts`). Каждая самостоятельная зона (шапка, фильтры, таблица/список, форма, модалка, таймер) выносится в отдельный небольшой файл (< 150–180 строк) с одной ответственностью.
 2. **Переиспользование существующего**: перед созданием любого UI-элемента, хелпера или хука сначала проверь `shared/ui`, `shared/lib` и `entities/*/ui` (через `graphify query` или поиск). Если паттерн нужен в двух и более местах (дропдаун, подтверждение, пагинация, формат даты, `URLSearchParams`, `useDismissable`) — сразу используй существующий или вынеси в `shared/`, не дублируй.
 3. **Плоский JSX**: никаких вложенных тернарников (`a ? b : c ? d : e`). Используй ранние возвраты и короткие хелперы.
```

### `.opencode/skills/ui-system-and-a11y/SKILL.md` — изменён

```diff
@@ -8,6 +8,8 @@ description: >-
 
 # UI System & Accessibility
 
+Источник палитры, типографики и компонентов — `DESIGN.md`; hex-значения в компонентах не дублируются. Токены заданы в `:root`, тёмная тема по умолчанию, светлая — через `data-theme="light"`.
+
 1. **Палитра 60-30-10**: 60% фон (`--bg`), 30% поверхности (`--surface` / `--surface-alt` + `--border`), 10% акценты (`--primary`, `--accent`, семантика только точечно). `data-mode` не заводить.
 2. **CSS Modules**: локальные стили новых слайсов и страниц — в `*.module.css` рядом с компонентом; в `index.css` остаются только `:root`-токены, reset и базовые примитивы.
 3. **Типографика**: `font-variant-numeric: tabular-nums` обязателен для часов, кодов комнат, счётчиков и таблиц.
```

### `DESIGN.md` — изменён

```diff
@@ -1,37 +1,45 @@
 ---
 name: Chess Application
-description: Тёплый «клубный стол» — сукно, дерево и латунь для комнат, партий и аутентификации.
+description: Тёмный минимализм (dark-first) с чистой светлой темой; токены едины, акценты — только в точках фокуса.
 colors:
-  bg: "#ece5d7"
-  surface: "#fbf8f0"
-  surface-alt: "#e3d9c4"
-  text: "#232920"
-  muted: "#626954"
-  border: "#cfc3ab"
-  primary: "#205b49"
-  primary-text: "#f8f4e8"
-  accent: "#a97b3c"
-  accent-soft: "#f2e5c8"
-  board-light: "#e9ddc2"
-  board-dark: "#4c7b60"
-  wood: "#8a603c"
-  wood-dark: "#674329"
-  danger: "#a13a2f"
-  danger-bg: "#f6e2dd"
-  success: "#2f6b4f"
-  success-bg: "#e3efe2"
-  bg-dark: "#151a17"
-  surface-dark: "#202720"
-  surface-alt-dark: "#2a332b"
-  text-dark: "#ece9da"
-  muted-dark: "#a9b0a0"
-  border-dark: "#3d473d"
-  primary-dark: "#5fa585"
-  accent-dark: "#d1a45e"
-  accent-soft-dark: "#3b3223"
-  board-light-dark: "#cfc2a2"
-  board-dark-dark: "#35614b"
-  wood-dark-theme: "#7a5336"
+  dark:
+    bg: "#161512"
+    surface: "#201e1a"
+    surface-alt: "#2a2722"
+    text: "#f0efea"
+    muted: "#9c9a92"
+    border: "rgba(255, 255, 255, 0.09)"
+    primary: "#3fa36c"
+    primary-text: "#0d1611"
+    accent: "#d4a359"
+    accent-soft: "rgba(212, 163, 89, 0.16)"
+    danger: "#e06c5f"
+    danger-bg: "rgba(224, 108, 95, 0.14)"
+    success: "#4fc183"
+    success-bg: "rgba(79, 193, 131, 0.14)"
+    board-light: "#eeeed2"
+    board-dark: "#769656"
+    wood: "#302d27"
+    wood-dark: "#23201b"
+  light:
+    bg: "#f6f6f4"
+    surface: "#ffffff"
+    surface-alt: "#ecece8"
+    text: "#1a1a18"
+    muted: "#666660"
+    border: "#e2e2dc"
+    primary: "#2e8b57"
+    primary-text: "#ffffff"
+    accent: "#b88435"
+    accent-soft: "#f5ebd8"
+    danger: "#c0392b"
+    danger-bg: "#fdecea"
+    success: "#247a4b"
+    success-bg: "#e7f5ed"
+    board-light: "#eeeed2"
+    board-dark: "#769656"
+    wood: "#d6d3cb"
+    wood-dark: "#b8b4aa"
 typography:
   body:
     fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
@@ -64,118 +72,126 @@ spacing:
   xxl: "32px"
 components:
   button-primary:
-    backgroundColor: "{colors.primary}"
-    textColor: "{colors.primary-text}"
+    backgroundColor: "{colors.dark.primary}"
+    textColor: "{colors.dark.primary-text}"
     rounded: "{rounded.sm}"
     padding: "11px 16px"
   button-ghost:
     backgroundColor: "transparent"
-    textColor: "{colors.text}"
+    textColor: "{colors.dark.text}"
     rounded: "{rounded.sm}"
     padding: "11px 16px"
   button-danger:
-    backgroundColor: "{colors.danger}"
-    textColor: "{colors.surface}"
+    backgroundColor: "{colors.dark.danger}"
+    textColor: "{colors.dark.surface}"
     rounded: "{rounded.sm}"
     padding: "11px 16px"
   card:
-    backgroundColor: "{colors.surface}"
+    backgroundColor: "{colors.dark.surface}"
     rounded: "{rounded.lg}"
     padding: "{spacing.xl}"
   board:
-    backgroundColor: "{colors.board-dark}"
+    backgroundColor: "{colors.dark.board-dark}"
     rounded: "{rounded.board}"
   notice-held:
-    backgroundColor: "{colors.accent-soft}"
-    textColor: "{colors.text}"
+    backgroundColor: "{colors.dark.accent-soft}"
+    textColor: "{colors.dark.text}"
     rounded: "{rounded.sm}"
     padding: "{spacing.md}"
 ---
 
 ## Overview
 
-**Creative North Star: «Клубный стол»**
+**Creative North Star: тёмный минимализм (dark-first)**
 
-Интерфейс — не витрина и не спортивный терминал, а стол в шахматном клубе: тёплая бумага, зелёное сукно под фигурами, деревянная рамка и латунные метки. Публичные экраны остаются центрированными и спокойными; приватные строятся вокруг карты матча. Комната и живая партия занимают одно и то же место: карточка ожидания разворачивается в доску с панелью хода, без перехода на другой маршрут.
+Интерфейс — тихая рабочая поверхность, на которой доска и главные действия остаются единственными точками интереса. Тёмная тема задана в `:root`; светлая включается через `data-theme="light"` и хранится в `localStorage`. `data-mode` не используется.
 
-Плотность намеренно двухуровневая: доска и часы дышат, список ходов и состояние партии — плотные и табулярные. Латунь — не декор ради декора, а язык состояния: активные часы, выбранная клетка, последний ход, висящее предложение ничьи или отмены. Тёмная тема переопределяется через `:root[data-theme='dark']`; выбор хранится в localStorage и учитывает `prefers-color-scheme`. Интерфейс локализован (RU/EN).
+Плотность двухуровневая: вокруг доски воздух, панель ходов и таблицы плотные. Акценты занимают не более 10% площади — кнопки, бордеры фокуса, бейджи, подсветка состояния. RU/EN — через `shared/i18n`, захардкоженных пользовательских строк нет.
 
 **Key Characteristics:**
 
-- Сукно — только фон доски; интерфейс остаётся бумажным.
-- Латунь обозначает состояние и активный выбор, а не украшение.
-- Цифры времени и кода комнаты — табулярные, читаются с первого взгляда.
+- Один фон `var(--bg)` и одна ширина контейнера для всех страниц; «бумажных» и «суконных» режимов больше нет.
+- Латунь (`--accent`) обозначает состояние: последний ход, выбранную клетку, висящее предложение; мигание запрещено.
+- Доска одинакова в обеих темах (`--board-light` / `--board-dark`), рамка тонкая, без тяжёлого дерева.
+- Часы, коды, счётчики и номера ходов — `font-variant-numeric: tabular-nums`.
 
 ## Colors
 
-Основная пара — глубокий клубный зелёный на кремовой бумаге; латунь держит состояния, красный — ошибки и угрозу королю, зелёный — успех.
+Правило **60-30-10**: 60% — фон `--bg` и воздух, 30% — поверхности `--surface` / `--surface-alt` и границы `--border`, 10% — `--primary`, `--accent` и семантика `--danger` / `--success`.
 
 ### Primary
 
-- **Клубный зелёный** (`{colors.primary}`): основные кнопки, бренд, активные ссылки; в тёмной теме светлеет (`{colors.primary-dark}`).
-- **Латунь** (`{colors.accent}`): код комнаты, активные часы, выбранная клетка, подсвеченное ожидающее действие; фон бланка — `{colors.accent-soft}`.
+- `--primary`: главные CTA, активная ссылка в шапке, `focus-visible` полей. Тёмная тема `#3fa36c`, светлая `#2e8b57`.
+- `--accent`: последний ход, премув, бейджи, подсветка ожидающего действия. Фон подсказок — `--accent-soft`.
 
 ### Neutral
 
-- **Бумага** (`{colors.surface}`), **стянутый фон стола** (`{colors.bg}`), **папка** (`{colors.surface-alt}`): три уровня одной тёплой нейтральной гаммы.
-- **Чернила** (`{colors.text}`) и **карандаш** (`{colors.muted}`): текст и вторичные подписи; на цветном фоне вторичный текст берётся из того же оттенка, а не серым.
-- **Сукно** (`{colors.board-dark}`) и **светлая клетка** (`{colors.board-light}`): только доска; **дерево** (`{colors.wood}`) — её рамка.
+- `--bg`, `--surface`, `--surface-alt`: три уровня одной нейтральной гаммы без жёлтого оттенка в светлой теме.
+- `--text` и `--muted`: основной и вторичный текст; на цветном фоне вторичный текст не серый, а из той же палитры.
+- `--board-light` и `--board-dark`: только шахматная доска; `--wood` / `--wood-dark` — её тонкая кромка, не фон интерфейса.
 
-**The Suicide-Free Surface Rule.** Текстура сукна и дерева не выходит за пределы доски: кнопки, поля и панели остаются бумажными.
+**The Board Boundary Rule.** Цвета и текстуры доски не выходят за пределы доски: кнопки, поля и панели остаются нейтральными поверхностями.
 
 ## Typography
 
-**Display / Body Font:** Inter с системным fallback — один шрифт на весь интерфейс. Иерархия строится размером, весом и межстрочным интервалом, а не сменой гарнитуры. Для фигур используется системный набор шахматных глифов; для времени и кода — табулярные цифры.
+Один Inter с системным fallback. Иерархия строится размером, весом и межстрочным интервалом, а не сменой гарнитуры. Для фигур — системные шахматные глифы.
 
 ### Hierarchy
 
-- **Page title** (700, 1.6rem, 1.2): заголовок страницы и хаба комнат.
+- **Page title** (700, 1.6rem, 1.2): заголовок страницы.
 - **Panel title** (600, 1.15rem): заголовок карточки и панели партии.
 - **Body** (400, 1rem, 1.5): формы, описания, списки.
-- **Label** (400, 0.875rem): подписи полей; вторичный текст — `{colors.muted}`.
-- **Clock** (700, 1.1rem, tabular-nums): таймеры и код комнаты.
+- **Label** (400, 0.875rem): подписи полей; вторичный текст — `--muted`.
+- **Clock** (700, 1.1rem, tabular-nums): таймеры, код комнаты, номера ходов.
 
-**The Tabular Rule.** Всё, что меняется во времени (часы, номера ходов, код), использует табулярные цифры — строки не должны «прыгать».
+**The Tabular Rule.** Всё, что меняется во времени, использует табулярные цифры — строки не «прыгают».
 
 ## Layout
 
-Публичные экраны центрируются в `min-height: 100vh` сеткой `place-items: center`. Приватные имеют шапку и контент `.page` (`max-width: 720px`); игровые страницы используют `.page--wide` (`max-width: 1120px`). Карта матча — сетка `minmax(0, 1fr) + 340px` с зазором 24px; на ширине до 900px она становится одной колонкой, доска идёт первой, панель — под ней. Нижняя граница адаптивности — 360px; на узких экранах уменьшаются отступы и рамка доски.
+Публичные экраны центрируются и используют карточку `max-width: 420px`; `/privacy` — читаемая колонка `max-width: 68ch`. Приватные страницы живут в контейнере `max-width: 1120px`, игровой экран — `1240px`. Карта матча — сетка `minmax(0, 1fr) + 340px` с зазором 24px; до 900px она становится одной колонкой, доска идёт первой. Нижняя граница адаптивности — 360px.
 
 ## Elevation & Depth
 
-Глубина создаётся тонкой границей и мягкой тенью со смещением (`--shadow`): `0 14px 30px rgba(52, 41, 23, 0.16)` в светлой теме и `0 14px 32px rgba(0, 0, 0, 0.4)` в тёмной. Доска отделяется деревом и внутренним тёмным ободом; карточки не вкладываются друг в друга.
+Глубина — тонкая граница `--border` и мягкая тень `--shadow` (только у всплывающих панелей). Карточки не вкладываются друг в друга; градиентный текст, свечение и декоративные тени запрещены.
 
 ## Shapes
 
-Поля, кнопки и уведомления — `{rounded.sm}`; панели — `{rounded.md}`; карточки — `{rounded.lg}`; бейджи — `{rounded.pill}`; доска — `{rounded.board}`. Переключатель темы — окружность. Границы тонкие, скругления единообразны, жёстких офсетных теней нет.
+Поля, кнопки и уведомления — `{rounded.sm}`; панели — `{rounded.md}`; карточки — `{rounded.lg}`; бейджи — `{rounded.pill}`; доска — `{rounded.board}`. Переключатель темы — окружность.
 
 ## Components
 
 ### Buttons
 
-- **Shape:** скругление 10px, padding 11px 16px.
-- **Primary:** `{colors.primary}` / `{colors.primary-text}`; при наведении слегка светлеет, фокус — латунное кольцо.
-- **Ghost:** прозрачный фон и граница `{colors.border}`.
-- **Danger:** `{colors.danger}` для сдачи и ошибок.
-- **Disabled:** opacity 0.55, курсор по умолчанию.
+- Primary: `--primary` / `--primary-text`, фокус — кольцо `--accent`.
+- Ghost: прозрачный фон и граница `--border`.
+- Danger: `--danger` для сдачи, блокировки и ошибок.
+- Disabled: opacity 0.55, курсор по умолчанию.
 
 ### Inputs
 
-Фон `{colors.surface}`, граница `{colors.border}`, радиус 10px; фокус — латунное кольцо, ошибка — граница `{colors.danger}`. Код комнаты ‒ крупные табулярные символы с трекингом.
+Фон `--surface`, граница `--border`, радиус 10px; фокус — кольцо `--accent`, ошибка — граница `--danger`. Код комнаты — крупные табулярные символы с трекингом.
 
 ### Match card and board
 
-Карта матча — бумажная поверхность с границей и мягкой тенью; внутри — доска на деревянной рамке и панель состояния. Клетки последнего хода получают лёгкий латунный тон, выбранная — латунный обод, шах — красный обод. Переход из ожидания в партию — один короткий переход transform (220ms, ease-out); других анимаций нет.
+Доска и панель состояния лежат в одной карте `--surface` с тонкой границей. Клетки последнего хода получают лёгкий `--accent`, выбранная — акцентный обод, шах — `--danger`. Переход из ожидания в партию — один короткий `transform` (220ms, ease-out); других анимаций нет.
 
 ### Held notice
 
-Уведомление о предложении ничьи или отмене хода имеет фон `{colors.accent-soft}` и латунную границу, остаётся видимым, пока игрок не ответит, — мигание запрещено.
+Висящее предложение ничьи или отмены хода имеет фон `--accent-soft`, остаётся видимым до ответа игрока и появляется только после действия.
+
+### Menus and confirmations
+
+Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер. Нативные `<details>` для меню не используются. Важные статусы объявляются через `aria-live="polite"` или `role="alert"`.
+
+## Styles in code
+
+Локальные стили слайсов и страниц лежат в `*.module.css` рядом с компонентом. В `index.css` остаются только `:root`-токены, reset и базовые примитивы (`.button`, `.field__input`, `.alert`, `.badge`). Значения токенов не дублируются в компонентах.
 
 ## Do's and Don'ts
 
-- **Do** держать сукно и дерево только на доске; интерфейс — бумажный.
-- **Do** подсвечивать состояние латунью и сохранять его до ответа игрока.
-- **Do** показывать часы и код табулярными цифрами, focus — латунным кольцом.
-- **Don't** использовать градиентный текст, свечение и вложенные карточки.
-- **Don't** превращать текстуры доски в фон интерфейса или добавлять декоративные анимации.
-- **Don't** ставить серый текст на цветном фоне и выдумывать брендовые элементы.
+- **Do** держи акценты точечными и сохраняй состояние до ответа игрока.
+- **Do** показывай часы, коды и таблицы табулярными цифрами.
+- **Do** используй общие `:root`-токены и CSS Modules для новых экранов.
+- **Don't** заводи `data-mode`, градиентный текст, свечение и вложенные карточки.
+- **Don't** выноси цвета доски в фон интерфейса или добавляй декоративные анимации.
+- **Don't** хардкодь пользовательские строки и значения токенов.
```

### `apps/client/.impeccable/surfaces/src-app-router-tsx.md` — изменён

```diff
@@ -7,18 +7,18 @@ related_targets: []
 
 # Game & room surfaces — apps/client
 
-Scope: web, React 19 + Vite, FSD; режим Operate. Аудитория: зарегистрированный игрок, который хочет быстро сесть за партию; сценарий — комната-хаб как вход в игру, одинаково на desktop и mobile (360–1440px). Job: создать или занять комнату, сесть за доску, сделать ход и получить состояние по `game:state`. Real content: `RoomDto`, `GameStateDto`, `WS_EVENTS`, RU/EN, светлая и тёмная темы. Constraints: `@chess/shared` — единственный источник типов; TanStack Query для `['room', id]` / `['game', id]`, Zustand только для ориентации доски и выбранной клетки; сервер авторитетен. Глобальный охват: новый мир применяется ко всему клиенту, включая auth и home; `DESIGN.md` переписывается по факту сборки. Open: способ ввода и набор фигур; QR комнаты и уведомление о реванше ждут бэкенд.
+Scope: web, React 19 + Vite, FSD; режим Operate. Аудитория: зарегистрированный игрок, который хочет быстро сесть за партию; сценарий — комната-хаб как вход в игру, одинаково на desktop и mobile (360–1440px). Job: создать или занять комнату, сесть за доску, сделать ход и получить состояние по `game:state`. Real content: `RoomDto`, `GameStateDto`, `WS_EVENTS`, RU/EN. Constraints: `@chess/shared` — единственный источник типов; TanStack Query для `['room', id]` / `['game', id]`, Zustand только для ориентации доски и выбранной клетки; сервер авторитетен. Дизайн-система и токены — в `DESIGN.md`: dark-first, `data-theme="light"` для светлой темы, `data-mode` не используется.
 
 ## Direction contract
 
 THESIS: комната не дублирует партию и не уводит с экрана — карта матча на месте разворачивается в доску, когда садится соперник; отказ от привычного «lobby → переход → game».
 
-OWN-WORLD: тёмно-зелёное сукно как фон доски, тёплое дерево как рамка, латунь как обод активных часов, кремовый бланк для списка ходов и комнат; деловой sans и табулярные цифры; низкая плотность вокруг доски, плотная колонка ходов. Сукно и дерево не становятся фоном интерфейса.
+OWN-WORLD: глубокий тёплый графит `--bg`, нейтральные поверхности `--surface`/`--surface-alt`, тонкие границы; доска с зелёными полями `--board-light`/`--board-dark`, акцент `--primary` на главных действиях, латунь `--accent` только на состояниях (последний ход, премув, бейджи). Табулярные цифры, низкая плотность вокруг доски, плотная колонка ходов. Цвета доски не становятся фоном интерфейса.
 
 STORY: игрок видит код комнаты, чип цвета и штамп контроля времени; понимает, кто уже за столом; сел соперник — карта становится партией без навигации; предложение ничьей или takeback остаётся подсвеченным, пока игрок не ответит.
 
 FIRST VIEWPORT: desktop — доска по центру слева, справа карта матча/панель партии с кодом, слотами игроков, часами и действиями; мобильный — доска первая, панель под ней, часы над доской. Первичное действие — «Создать комнату» и поле кода в карте.
 
-FORM: «Клубный стол», позиция 5 в упорядоченном списке; seed:93e606f60b81a08f. Signature move: разворот карты матча в панель партии на том же месте. Raise: изменение держится, пока не замечено (дисциплина gate board).
+FORM: «Тёмный минимализм (dark-first)» по `DESIGN.md`. Signature move: разворот карты матча в панель партии на том же месте. Raise: изменение держится, пока не замечено (дисциплина gate board).
 
 FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
```
