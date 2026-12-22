import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { LogoutAllButton, LogoutButton } from '@/features/logout';
import { BurgerMenu, HeaderNav } from '@/features/navigation';
import { NotificationBell } from '@/features/notifications';
import { ru } from '@/shared/i18n';
import { LanguageToggle, ThemeToggle } from '@/shared/ui';

import styles from './PrivateLayout.module.css';

export function PrivateLayout() {
  const { data: user } = useSession();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setAccountOpen(false), [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [accountOpen]);

  return (
    <div className="private-layout">
      <header className={`header ${styles.header}`}>
        <div className="header__left">
          <Link className="brand" to="/">
            {ru.appName}
          </Link>
          <HeaderNav />
        </div>
        <div className="header__side">
          <div className="header__account" ref={accountRef}>
            <button
              type="button"
              className="header__user"
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              onClick={() => setAccountOpen((open) => !open)}
            >
              {user?.username ?? ru.nav.menu}
            </button>
            {accountOpen && (
              <div className="header__account-menu" role="menu">
                <Link
                  className="header__account-link"
                  to="/profile"
                  role="menuitem"
                  onClick={() => setAccountOpen(false)}
                >
                  {ru.nav.profile}
                </Link>
                <LogoutButton />
                <LogoutAllButton />
              </div>
            )}
          </div>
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
