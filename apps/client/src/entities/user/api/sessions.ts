import type { SessionsResponseDto } from '@chess/shared';

import { apiRequest } from '@/shared/api';

export async function fetchSessions(): Promise<SessionsResponseDto['sessions']> {
  const data = await apiRequest<SessionsResponseDto>('/auth/sessions');
  return data.sessions;
}

export async function revokeSession(id: string): Promise<void> {
  await apiRequest(`/auth/sessions/${id}`, { method: 'DELETE' });
}
