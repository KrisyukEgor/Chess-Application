import { NavLink } from 'react-router-dom';

import { headerNavItems } from '@/features/navigation/model/nav-items';
import { ru } from '@/shared/i18n';

import styles from './HeaderNav.module.css';

interface HeaderNavProps {
  isAdmin?: boolean;
}

export function HeaderNav({ isAdmin = false }: HeaderNavProps) {
  return (
    <nav className={styles.nav} aria-label={ru.nav.title}>
      {headerNavItems(isAdmin).map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `${styles.link}${isActive ? ` ${styles.linkActive}` : ''}`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
