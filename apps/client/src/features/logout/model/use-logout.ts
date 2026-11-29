import { useMutation, useQueryClient } from '@tanstack/react-query';

import { clearSessionCache, logout, logoutAll } from '@/entities/user';

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSettled: () => clearSessionCache(queryClient),
  });
}

export function useLogoutAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logoutAll,
    onSettled: () => clearSessionCache(queryClient),
  });
}
