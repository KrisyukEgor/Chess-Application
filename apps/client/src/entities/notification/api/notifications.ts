import type {
  NotificationDto,
  NotificationPageDto,
  NotificationSettingsDto,
} from '@chess/shared';

import { apiRequest } from '@/shared/api';

export function getNotifications(page = 1): Promise<NotificationPageDto> {
  return apiRequest<NotificationPageDto>(`/notifications?page=${page}`);
}

export function getUnreadCount(): Promise<{ count: number }> {
  return apiRequest<{ count: number }>('/notifications/unread-count');
}

export function markRead(id: string): Promise<NotificationDto> {
  return apiRequest<NotificationDto>(`/notifications/${id}/read`, { method: 'POST' });
}

export function markAllRead(): Promise<void> {
  return apiRequest<void>('/notifications/read-all', { method: 'POST' });
}

export function removeNotification(id: string): Promise<void> {
  return apiRequest<void>(`/notifications/${id}`, { method: 'DELETE' });
}

export function getNotificationSettings(): Promise<NotificationSettingsDto> {
  return apiRequest<NotificationSettingsDto>('/notifications/settings');
}

export function updateNotificationSettings(
  input: Partial<NotificationSettingsDto>,
): Promise<void> {
  return apiRequest<void>('/notifications/settings', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
