import type { ReactNode } from 'react';

import { useAdminStats } from '@/features/admin/model/use-admin';
import type { AdminPeriodState, Period } from '@/features/admin/model/use-admin-period';
import styles from '@/features/admin/ui/AdminPanel.module.css';
import { ZoneError } from '@/features/admin/ui/shared';
import { ru } from '@/shared/i18n';

function Metric({
  label,
  value,
  loading,
  danger = false,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
  danger?: boolean;
}) {
  let content: ReactNode = '—';
  if (loading) content = <span className={styles.skeletonValue} aria-hidden="true" />;
  else if (value !== undefined) content = value;

  const showDanger = danger && (value ?? 0) > 0;
  return (
    <div className={styles.metric}>
      <span className={styles.metricLabel}>{label}</span>
      <strong className={`${styles.metricValue}${showDanger ? ` ${styles.metricValueDanger}` : ''}`}>
        {content}
      </strong>
    </div>
  );
}

export function AdminSummary({ period }: { period: AdminPeriodState }) {
  const stats = useAdminStats(period.statsParams, period.statsEnabled);
  const enabled = period.statsEnabled;
  const loading = stats.isLoading && enabled;

  return (
    <section className={styles.summary} aria-label={ru.admin.summary}>
      <div className={styles.summaryHead}>
        <h2 className={styles.panelTitle}>{ru.admin.summary}</h2>
        <div className={styles.periodControls}>
          <select
            className={`field__input ${styles.periodSelect}`}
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
                className={`field__input ${styles.dateInput}`}
                type="date"
                aria-label={ru.admin.from}
                value={period.from}
                onChange={(event) => period.setFrom(event.target.value)}
              />
              <span aria-hidden="true">—</span>
              <input
                className={`field__input ${styles.dateInput}`}
                type="date"
                aria-label={ru.admin.to}
                value={period.to}
                onChange={(event) => period.setTo(event.target.value)}
              />
            </div>
          )}
        </div>
      </div>
      {period.hint && <p className={styles.periodHint}>{period.hint}</p>}
      <div className={styles.metrics}>
        <Metric
          label={ru.admin.registrations}
          value={enabled ? stats.data?.registrations : undefined}
          loading={loading}
        />
        <Metric
          label={ru.profile.games}
          value={enabled ? stats.data?.games : undefined}
          loading={loading}
        />
        <Metric
          label={ru.admin.blockedCount}
          value={enabled ? stats.data?.blocked : undefined}
          loading={loading}
          danger
        />
      </div>
      {enabled && stats.error && (
        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
      )}
    </section>
  );
}
