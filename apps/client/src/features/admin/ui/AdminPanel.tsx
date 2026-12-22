import { type KeyboardEvent,useState } from 'react';

import { useSession } from '@/entities/user';
import { useAdminActions } from '@/features/admin/model/use-admin';
import { useAdminPeriod } from '@/features/admin/model/use-admin-period';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { AdminAuditTab } from './audit';
import { AdminSettingsCard } from './settings';
import { AdminSummary } from './summary';
import { AdminUsersTab } from './users';

type Tab = 'users' | 'audit';

const TABS: Array<{ id: Tab; label: string; panelId: string }> = [
  { id: 'users', label: ru.admin.users, panelId: 'admin-panel-users' },
  { id: 'audit', label: ru.admin.audit, panelId: 'admin-panel-audit' },
];

export function AdminPanel() {
  const { data: user } = useSession();
  const [tab, setTab] = useState<Tab>('users');
  const period = useAdminPeriod();
  const actions = useAdminActions();

  if (user?.role !== 'admin') {
    return <p className="alert alert--error">{ru.admin.forbidden}</p>;
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const offset = event.key === 'ArrowRight' ? 1 : TABS.length - 1;
    const next = TABS[(index + offset) % TABS.length];
    setTab(next.id);
    document.getElementById(`admin-tab-${next.id}`)?.focus();
  };

  return (
    <div className={styles.root}>
      <AdminSummary period={period} />
      <div className={styles.mainGrid}>
        <section className={styles.card} aria-label={tab === 'users' ? ru.admin.users : ru.admin.audit}>
          <div className={styles.tabs} role="tablist" aria-label={ru.admin.tabsLabel}>
            {TABS.map((item, index) => (
              <button
                key={item.id}
                id={`admin-tab-${item.id}`}
                className={`${styles.tab}${tab === item.id ? ` ${styles.tabActive}` : ''}`}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                aria-controls={item.panelId}
                tabIndex={tab === item.id ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div
            className={styles.tabPanel}
            id={`admin-panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`admin-tab-${tab}`}
          >
            {tab === 'users' ? (
              <AdminUsersTab actions={actions} currentUserId={user.id} />
            ) : (
              <AdminAuditTab />
            )}
          </div>
        </section>
        <AdminSettingsCard actions={actions} />
      </div>
    </div>
  );
}
