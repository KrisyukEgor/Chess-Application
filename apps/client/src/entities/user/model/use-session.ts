import { useQuery } from '@tanstack/react-query';

import { fetchSession } from '@/entities/user/api/auth';
import { sessionKeys } from '@/entities/user/model/query-keys';

export function useSession() {
  return useQuery({
    queryKey: sessionKeys.session,
    queryFn: fetchSession,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}
