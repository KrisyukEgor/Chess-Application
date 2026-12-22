import type { AdminListParams, AdminStatsParams } from '@/entities/admin/api/admin';

export const adminKeys = {
  all: ['admin'] as const,
  users: (params: AdminListParams) => ['admin', 'users', params] as const,
  audit: (page: number) => ['admin', 'audit', page] as const,
  settings: ['admin', 'settings'] as const,
  stats: (params: AdminStatsParams) => ['admin', 'stats', params] as const,
} as const;
