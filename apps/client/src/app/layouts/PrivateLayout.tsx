import { Link, Outlet } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { BurgerMenu, HeaderNav } from '@/features/navigation';
import { NotificationBell } from '@/features/notifications';
import { ru } from '@/shared/i18n';
import { LanguageToggle, ThemeToggle } from '@/shared/ui';

export function PrivateLayout() {
  const { data: user } = useSession();

  return (
    <div className="private-layout">
      <header className="header">
        <Link className="brand" to="/">
          {ru.appName}
        </Link>
        <HeaderNav />
        <div className="header__side">
          <span className="header__user">{user?.username}</span>
          <NotificationBell />
          <LanguageToggle />
          <ThemeToggle />
          <BurgerMenu />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
