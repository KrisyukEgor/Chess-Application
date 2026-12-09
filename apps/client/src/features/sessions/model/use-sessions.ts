import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchSessions, revokeSession, sessionKeys } from '@/entities/user';

export function useSessions() {
  return useQuery({
    queryKey: sessionKeys.sessions,
    queryFn: ({ signal }) => fetchSessions(signal),
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: revokeSession,
    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionKeys.sessions }),
  });
}
