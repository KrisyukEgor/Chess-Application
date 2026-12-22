import type {
  AdminSettingsDto,
  AdminStatsDto,
  AdminUserPageDto,
  AuditLogDto,
} from '@chess/shared';

import { apiRequest } from '@/shared/api';

export interface AdminListParams {
  page?: number;
  query?: string;
  blocked?: boolean;
}

function query(params: AdminListParams): string {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.query) search.set('query', params.query);
  if (params.blocked !== undefined) search.set('blocked', String(params.blocked));
  const result = search.toString();
  return result ? `?${result}` : '';
}

export function listAdminUsers(
  params: AdminListParams = {},
  signal?: AbortSignal,
): Promise<AdminUserPageDto> {
  return apiRequest<AdminUserPageDto>(`/admin/users${query(params)}`, { signal });
}

export function blockUser(id: string, reason: string): Promise<void> {
  return apiRequest<void>(`/admin/users/${id}/block`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function unblockUser(id: string, reason: string): Promise<void> {
  return apiRequest<void>(`/admin/users/${id}/unblock`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function forceLogout(id: string, reason: string): Promise<void> {
  return apiRequest<void>(`/admin/users/${id}/logout`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export const AUDIT_PAGE_SIZE = 20;

export function getAudit(page = 1, signal?: AbortSignal): Promise<AuditLogDto[]> {
  return apiRequest<AuditLogDto[]>(`/admin/audit?page=${page}`, { signal });
}

export function getSettings(signal?: AbortSignal): Promise<AdminSettingsDto> {
  return apiRequest<AdminSettingsDto>('/admin/settings', { signal });
}

export function updateSettings(input: Partial<AdminSettingsDto>): Promise<AdminSettingsDto> {
  return apiRequest<AdminSettingsDto>('/admin/settings', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export interface AdminStatsParams {
  days?: 7 | 30 | 90;
  from?: string;
  to?: string;
}

export function getAdminStats(
  params: AdminStatsParams,
  signal?: AbortSignal,
): Promise<AdminStatsDto> {
  const search = new URLSearchParams();
  if (params.days) search.set('days', String(params.days));
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  return apiRequest<AdminStatsDto>(`/admin/stats?${search.toString()}`, { signal });
}
