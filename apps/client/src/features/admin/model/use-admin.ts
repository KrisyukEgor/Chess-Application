import type { AdminSettingsDto } from '@chess/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  adminKeys,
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
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: ({ signal }) => listAdminUsers(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAudit(page = 1) {
  return useQuery({
    queryKey: adminKeys.audit(page),
    queryFn: ({ signal }) => getAudit(page, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSettings() {
  return useQuery({ queryKey: adminKeys.settings, queryFn: ({ signal }) => getSettings(signal) });
}

export function useAdminStats(params: AdminStatsParams = { days: 7 }, enabled = true) {
  return useQuery({
    queryKey: adminKeys.stats(params),
    queryFn: ({ signal }) => getAdminStats(params, signal),
    enabled,
  });
}

export function useAdminActions() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: adminKeys.all });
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
      onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.settings }),
    }),
  };
}

export type AdminActions = ReturnType<typeof useAdminActions>;
export type { AdminSettingsDto };
