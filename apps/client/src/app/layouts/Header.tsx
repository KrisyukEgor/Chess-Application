import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { LogoutAllButton, LogoutButton } from '@/features/logout';
import { BurgerMenu, HeaderNav } from '@/features/navigation';
import { NotificationBell } from '@/features/notifications';
import { ru } from '@/shared/i18n';
import { ROUTES } from '@/shared/lib';
import { LanguageToggle, ThemeToggle } from '@/shared/ui';

import styles from './Header.module.css';

interface HeaderProps {
  variant: 'private' | 'public';
}

function Brand() {
  return (
    <Link className="brand" to={ROUTES.home} aria-label={ru.appName}>
      <span className={styles.brandText}>{ru.appName}</span>
    </Link>
  );
}

function ChevronIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m6 9 6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PrivateHeader() {
  const { data: user } = useSession();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setAccountOpen(false), [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [accountOpen]);

  const username = user?.username ?? ru.nav.menu;
  const initial = username.slice(0, 1).toUpperCase();
  const isAdmin = user?.role === 'admin';
  const accountActions = (
    <div className={styles.burgerAccount}>
      <p className={styles.menuLabel}>{ru.nav.account}</p>
      <LogoutButton />
      <LogoutAllButton />
    </div>
  );

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.left}>
          <Brand />
          <HeaderNav isAdmin={isAdmin} />
        </div>
        <div className={styles.right}>
          <NotificationBell />
          <LanguageToggle />
          <ThemeToggle />
          <div className={styles.account} ref={accountRef}>
            <Link
              className={styles.profile}
              to={ROUTES.profile}
              aria-label={`${ru.nav.profile}: ${username}`}
              title={username}
            >
              <span className={styles.avatar} aria-hidden="true">
                {initial}
              </span>
              <span className={styles.username}>{username}</span>
            </Link>
            <button
              ref={menuButtonRef}
              type="button"
              className={styles.menuTrigger}
              aria-label={ru.nav.accountMenu}
              aria-haspopup="true"
              aria-expanded={accountOpen}
              aria-controls="header-account-menu"
              onClick={() => setAccountOpen((open) => !open)}
            >
              <ChevronIcon />
            </button>
            {accountOpen && (
              <div id="header-account-menu" className={styles.menu}>
                <LogoutButton />
                <LogoutAllButton />
              </div>
            )}
          </div>
          <BurgerMenu accountActions={accountActions} />
        </div>
      </div>
    </header>
  );
}

function PublicHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Brand />
        <div className={styles.right}>
          <LanguageToggle />
          <ThemeToggle />
          <nav className={styles.guestNav} aria-label={ru.landing.navLabel}>
            <NavLink
              to={ROUTES.login}
              className={({ isActive }) =>
                `${styles.guestGhost}${isActive ? ` ${styles.guestGhostActive}` : ''}`
              }
            >
              {ru.landing.login}
            </NavLink>
            <NavLink
              to={ROUTES.register}
              className={({ isActive }) =>
                `${styles.guestPrimary}${isActive ? ` ${styles.guestPrimaryActive}` : ''}`
              }
            >
              {ru.landing.register}
            </NavLink>
          </nav>
        </div>
      </div>
    </header>
  );
}

export function Header({ variant }: HeaderProps) {
  return variant === 'private' ? <PrivateHeader /> : <PublicHeader />;
}
