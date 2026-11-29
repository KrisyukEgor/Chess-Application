import { NavLink, useLocation } from 'react-router-dom';

import { headerNavItems, privateNavItems } from '@/features/navigation/model/nav-items';
import { ru } from '@/shared/i18n';

export function HeaderNav() {
  const { pathname } = useLocation();
  const current =
    privateNavItems(true).find((item) => item.to === pathname) ??
    (pathname.startsWith('/room/') ? { to: '/room', label: ru.nav.room } : undefined);

  return (
    <>
      <span className="header__crumb">
        {ru.nav.youAreHere}: <strong>{current?.label ?? ru.nav.home}</strong>
      </span>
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
    </>
  );
}
