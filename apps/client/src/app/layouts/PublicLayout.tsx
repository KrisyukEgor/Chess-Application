import { Outlet, useLocation } from 'react-router-dom';

import { ROUTES } from '@/shared/lib';
import { LanguageToggle, ThemeToggle } from '@/shared/ui';

import styles from './PublicLayout.module.css';

export function PublicLayout() {
  const { pathname } = useLocation();
  const isLanding = pathname === ROUTES.home;

  return (
    <div className={`${styles.layout}${isLanding ? ` ${styles.landingLayout}` : ''}`}>
      {!isLanding && (
        <div className={styles.theme}>
          <LanguageToggle />
          <ThemeToggle />
        </div>
      )}
      <Outlet />
    </div>
  );
}
