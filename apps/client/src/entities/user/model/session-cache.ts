import type { QueryClient } from '@tanstack/react-query';

import { setAccessToken } from '@/shared/api';

export function clearSessionCache(queryClient: QueryClient): void {
  setAccessToken(null);
  queryClient.clear();
}
