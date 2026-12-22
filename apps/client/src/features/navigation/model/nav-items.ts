import { ru } from '@/shared/i18n';

export interface NavItem {
  to: string;
  label: string;
}

export function headerNavItems(isAdmin = false): NavItem[] {
  return [
    { to: '/room', label: ru.nav.play },
    { to: '/history', label: ru.nav.history },
    { to: '/friends', label: ru.nav.friends },
    ...(isAdmin ? [{ to: '/admin', label: ru.nav.admin }] : []),
  ];
}

export function privateNavItems(isAdmin: boolean): NavItem[] {
  return [
    { to: '/', label: ru.nav.home },
    ...headerNavItems(isAdmin),
    { to: '/profile', label: ru.nav.profile },
    { to: '/notifications', label: ru.nav.notifications },
  ];
}

export function publicNavItems(): NavItem[] {
  return [
    { to: '/login', label: ru.nav.login },
    { to: '/register', label: ru.nav.register },
    { to: '/forgot-password', label: ru.nav.forgot },
    { to: '/reset-password', label: ru.nav.reset },
    { to: '/confirm-email', label: ru.nav.confirm },
    { to: '/privacy', label: ru.nav.privacy },
  ];
}
