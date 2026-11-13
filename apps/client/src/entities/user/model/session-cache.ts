import type { QueryClient } from '@tanstack/react-query';

import { sessionKey } from '@/entities/user/model/use-session';
import { setAccessToken } from '@/shared/api';

export function clearSessionCache(queryClient: QueryClient): void {
  setAccessToken(null);
  queryClient.setQueryData(sessionKey, null);
  queryClient.removeQueries({ queryKey: ['sessions'] });
}
