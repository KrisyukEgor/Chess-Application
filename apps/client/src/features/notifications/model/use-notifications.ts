import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getNotifications,
  getNotificationSettings,
  getUnreadCount,
  markAllRead,
  markRead,
  notificationKeys,
  removeNotification,
  updateNotificationSettings,
} from '@/entities/notification';

const REFRESH_MS = 15_000;

export function useNotifications(page = 1) {
  return useQuery({
    queryKey: notificationKeys.list(page),
    queryFn: ({ signal }) => getNotifications(page, signal),
    refetchInterval: REFRESH_MS,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unread,
    queryFn: ({ signal }) => getUnreadCount(signal),
    refetchInterval: REFRESH_MS,
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: notificationKeys.settings,
    queryFn: ({ signal }) => getNotificationSettings(signal),
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });

  return {
    read: useMutation({ mutationFn: markRead, onSuccess: invalidate }),
    readAll: useMutation({ mutationFn: markAllRead, onSuccess: invalidate }),
    remove: useMutation({ mutationFn: removeNotification, onSuccess: invalidate }),
    settings: useMutation({ mutationFn: updateNotificationSettings, onSuccess: invalidate }),
  };
}
