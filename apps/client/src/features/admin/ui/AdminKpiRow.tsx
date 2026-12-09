import type { ReactNode } from 'react';

import { useAdminStats } from '@/features/admin/model/use-admin';
import type { AdminPeriodState, Period } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { ZoneError } from './AdminStates';

function KpiCard({
  label,
  value,
  isDanger,
  loading,
  incomplete,
}: {
  label: string;
  value: number | undefined;
  isDanger: boolean;
  loading: boolean;
  incomplete: boolean;
}) {
  let content: ReactNode = value;
  if (loading) content = <span className="admin-ledger-skeleton" aria-hidden="true" />;
  else if (incomplete || value === undefined) content = '—';

  const danger = isDanger && (value ?? 0) > 0;
  return (
    <div className={styles.kpiCard}>
      <span className={styles.kpiLabel}>{label}</span>
      <strong className={`${styles.kpiValue}${danger ? ` ${styles.kpiValueDanger}` : ''}`}>
        {content}
      </strong>
    </div>
  );
}

export function AdminKpiRow({ period }: { period: AdminPeriodState }) {
  const stats = useAdminStats(period.statsParams);

  return (
    <>
      <section className={styles.kpiGrid} aria-label={ru.admin.stats}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>{ru.admin.period}</span>
          <select
            className="field__input"
            aria-label={ru.admin.period}
            value={period.period}
            onChange={(event) => period.setPeriod(event.target.value as Period)}
          >
            <option value="7">{ru.admin.periodDays(7)}</option>
            <option value="30">{ru.admin.periodDays(30)}</option>
            <option value="90">{ru.admin.periodDays(90)}</option>
            <option value="custom">{ru.admin.customPeriod}</option>
          </select>
          {period.period === 'custom' && (
            <div className={styles.dates}>
              <input
                className="field__input"
                type="date"
                aria-label={ru.admin.from}
                value={period.from}
                onChange={(event) => period.setFrom(event.target.value)}
              />
              <span aria-hidden="true">—</span>
              <input
                className="field__input"
                type="date"
                aria-label={ru.admin.to}
                value={period.to}
                onChange={(event) => period.setTo(event.target.value)}
              />
            </div>
          )}
        </div>
        <KpiCard
          label={ru.admin.registrations}
          value={stats.data?.registrations}
          isDanger={false}
          loading={stats.isLoading}
          incomplete={period.customIncomplete}
        />
        <KpiCard
          label={ru.profile.games}
          value={stats.data?.games}
          isDanger={false}
          loading={stats.isLoading}
          incomplete={period.customIncomplete}
        />
        <KpiCard
          label={ru.admin.blocked}
          value={stats.data?.blocked}
          isDanger
          loading={stats.isLoading}
          incomplete={period.customIncomplete}
        />
      </section>
      {period.customIncomplete && <p className="room-hint">{ru.admin.periodHint}</p>}
      {stats.error && (
        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
      )}
    </>
  );
}
