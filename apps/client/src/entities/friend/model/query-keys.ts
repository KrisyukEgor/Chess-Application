export const friendKeys = {
  all: ['friend'] as const,
  list: ['friend', 'list'] as const,
  requests: (direction: 'incoming' | 'outgoing') => ['friend', 'requests', direction] as const,
  search: (query: string) => ['friend', 'search', query] as const,
  games: (id: string) => ['friend', 'games', id] as const,
  invitations: (direction: 'incoming' | 'outgoing') => ['friend', 'invitations', direction] as const,
} as const;
