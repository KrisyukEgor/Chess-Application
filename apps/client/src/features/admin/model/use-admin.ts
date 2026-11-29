import type { AdminSettingsDto } from '@chess/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  type AdminListParams,
  type AdminStatsParams,
  blockUser,
  forceLogout,
  getAdminStats,
  getAudit,
  getSettings,
  listAdminUsers,
  unblockUser,
  updateSettings,
} from '@/entities/admin';

export function useAdminUsers(params: AdminListParams) {
  return useQuery({ queryKey: ['admin-users', params], queryFn: () => listAdminUsers(params) });
}

export function useAudit() {
  return useQuery({ queryKey: ['admin-audit'], queryFn: () => getAudit() });
}

export function useSettings() {
  return useQuery({ queryKey: ['admin-settings'], queryFn: getSettings });
}

export function useAdminStats(params: AdminStatsParams = { days: 7 }) {
  return useQuery({ queryKey: ['admin-stats', params], queryFn: () => getAdminStats(params) });
}

export function useAdminActions() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
  };
  return {
    block: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) => blockUser(id, reason),
      onSuccess: invalidate,
    }),
    unblock: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) => unblockUser(id, reason),
      onSuccess: invalidate,
    }),
    logout: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) => forceLogout(id, reason),
      onSuccess: invalidate,
    }),
    settings: useMutation({
      mutationFn: updateSettings,
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
    }),
  };
}

export type { AdminSettingsDto };
