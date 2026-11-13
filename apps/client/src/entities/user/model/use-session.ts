import { useQuery } from '@tanstack/react-query';

import { fetchSession } from '@/entities/user/api/auth';

export const sessionKey = ['session'] as const;

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: fetchSession,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}
