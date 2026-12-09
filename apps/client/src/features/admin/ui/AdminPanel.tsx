import { useState } from 'react';

import { useSession } from '@/entities/user';
import { useAdminActions } from '@/features/admin/model/use-admin';
import { useAdminPeriod } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import { AdminAuditTab } from './AdminAuditTab';
import { AdminKpiRow } from './AdminKpiRow';
import styles from './AdminPanel.module.css';
import { AdminSettingsCard } from './AdminSettingsCard';
import { AdminUsersTab } from './AdminUsersTab';

export function AdminPanel() {
  const { data: user } = useSession();
  const [tab, setTab] = useState<'users' | 'audit'>('users');
  const period = useAdminPeriod();
  const actions = useAdminActions();

  if (user?.role !== 'admin') {
    return <p className="alert alert--error">{ru.admin.forbidden}</p>;
  }

  return (
    <div className={styles.root}>
      <AdminKpiRow period={period} />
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

          <AdminUsersTab active={tab === 'users'} period={period} actions={actions} />
          <AdminAuditTab active={tab === 'audit'} period={period} />
        </section>

        <AdminSettingsCard actions={actions} />
      </div>
    </div>
  );
}
