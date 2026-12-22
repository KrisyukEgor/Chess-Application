import { type ReactNode, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { type NavItem, privateNavItems, publicNavItems } from '@/features/navigation/model/nav-items';
import { ru } from '@/shared/i18n';

import styles from './BurgerMenu.module.css';

interface BurgerMenuProps {
  accountActions?: ReactNode;
}

export function BurgerMenu({ accountActions }: BurgerMenuProps) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { data: user } = useSession();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const links = (items: NavItem[]) =>
    items.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        className={({ isActive }) => `${styles.link}${isActive ? ` ${styles.linkActive}` : ''}`}
        onClick={() => setOpen(false)}
      >
        {item.label}
      </NavLink>
    ));

  return (
    <div className={styles.burger} ref={containerRef}>
      <button
        ref={buttonRef}
        className={styles.button}
        type="button"
        aria-label={open ? ru.nav.close : ru.nav.menu}
        aria-expanded={open}
        aria-controls="burger-menu-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.bar} />
        <span className={styles.bar} />
        <span className={styles.bar} />
      </button>
      {open && (
        <nav id="burger-menu-panel" className={styles.panel} aria-label={ru.nav.title}>
          <p className={styles.label}>{ru.nav.sections}</p>
          {links(privateNavItems(user?.role === 'admin'))}
          <p className={styles.label}>{ru.nav.public}</p>
          {links(publicNavItems())}
          {accountActions}
        </nav>
      )}
    </div>
  );
}
