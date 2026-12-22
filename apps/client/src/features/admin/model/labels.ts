import { ru } from '@/shared/i18n';

import type { PendingAction } from './types';

export function adminActionLabel(action: string): string {
  if (action === 'block') return ru.admin.block;
  if (action === 'unblock') return ru.admin.unblock;
  if (action === 'logout') return ru.admin.logout;
  return action;
}

export function adminConfirmTitle(action: PendingAction, username: string): string {
  if (action === 'block') return ru.admin.confirmBlock(username);
  if (action === 'unblock') return ru.admin.confirmUnblock(username);
  return ru.admin.confirmLogout(username);
}

export function adminActionHint(action: PendingAction): string {
  if (action === 'block') return ru.admin.hintBlock;
  if (action === 'unblock') return ru.admin.hintUnblock;
  return ru.admin.hintLogout;
}
