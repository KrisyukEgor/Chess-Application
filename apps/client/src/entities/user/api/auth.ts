import type { AuthUserDto } from '@chess/shared';

import { apiRequest, refreshSession } from '@/shared/api';

export async function fetchSession(): Promise<AuthUserDto | null> {
  const result = await refreshSession();
  return result?.user ?? null;
}

export async function logout(): Promise<void> {
  await apiRequest('/auth/logout', { method: 'POST' });
}

export async function logoutAll(): Promise<void> {
  await apiRequest('/auth/logout-all', { method: 'POST' });
}

export async function deleteAccount(password: string): Promise<void> {
  await apiRequest('/auth/account', {
    method: 'DELETE',
    body: JSON.stringify({ password }),
  });
}
