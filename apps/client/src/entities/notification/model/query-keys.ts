export const notificationKeys = {
  all: ['notifications'] as const,
  list: (page: number) => ['notifications', page] as const,
  unread: ['notifications', 'unread'] as const,
  settings: ['notifications', 'settings'] as const,
} as const;
