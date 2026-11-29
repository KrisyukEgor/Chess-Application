import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getNotifications,
  getNotificationSettings,
  getUnreadCount,
  markAllRead,
  markRead,
  removeNotification,
  updateNotificationSettings,
} from '@/entities/notification';

const REFRESH_MS = 15_000;

export function useNotifications(page = 1) {
  return useQuery({
    queryKey: ['notifications', page],
    queryFn: () => getNotifications(page),
    refetchInterval: REFRESH_MS,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: getUnreadCount,
    refetchInterval: REFRESH_MS,
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: ['notifications', 'settings'],
    queryFn: getNotificationSettings,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });

  return {
    read: useMutation({ mutationFn: markRead, onSuccess: invalidate }),
    readAll: useMutation({ mutationFn: markAllRead, onSuccess: invalidate }),
    remove: useMutation({ mutationFn: removeNotification, onSuccess: invalidate }),
    settings: useMutation({ mutationFn: updateNotificationSettings, onSuccess: invalidate }),
  };
}
