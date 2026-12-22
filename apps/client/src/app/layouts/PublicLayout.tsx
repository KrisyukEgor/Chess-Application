import { Outlet, useLocation } from 'react-router-dom';

import { ROUTES } from '@/shared/lib';

import { Header } from './Header';
import styles from './PublicLayout.module.css';

export function PublicLayout() {
  const { pathname } = useLocation();
  const isLanding = pathname === ROUTES.home;

  return (
    <div className={styles.layout}>
      <Header variant="public" />
      <main className={`${styles.content}${isLanding ? ` ${styles.contentLanding}` : ''}`}>
        <Outlet />
      </main>
    </div>
  );
}
