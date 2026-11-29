import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { type NavItem, privateNavItems, publicNavItems } from '@/features/navigation/model/nav-items';
import { ru } from '@/shared/i18n';

export function BurgerMenu() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { data: user } = useSession();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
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
        className={({ isActive }) => `burger__link${isActive ? ' burger__link--active' : ''}`}
        onClick={() => setOpen(false)}
      >
        {item.label}
      </NavLink>
    ));

  return (
    <div className="burger" ref={containerRef}>
      <button
        className="burger__button"
        type="button"
        aria-label={open ? ru.nav.close : ru.nav.menu}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
        <span />
      </button>
      {open && (
        <nav className="burger__panel" aria-label={ru.nav.title}>
          <p className="field__label">{ru.nav.sections}</p>
          {links(privateNavItems(user?.role === 'admin'))}
          <p className="field__label">{ru.nav.public}</p>
          {links(publicNavItems())}
        </nav>
      )}
    </div>
  );
}
