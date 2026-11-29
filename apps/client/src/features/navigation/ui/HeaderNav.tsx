import { NavLink } from 'react-router-dom';

import { headerNavItems } from '@/features/navigation/model/nav-items';
import { ru } from '@/shared/i18n';

export function HeaderNav() {
  return (
    <nav className="header__nav" aria-label={ru.nav.title}>
      {headerNavItems().map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `header__link${isActive ? ' header__link--active' : ''}`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
