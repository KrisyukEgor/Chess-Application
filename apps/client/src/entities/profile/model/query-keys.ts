export const profileKeys = {
  all: ['profile'] as const,
  me: ['profile', 'me'] as const,
  byId: (id: string) => ['profile', id] as const,
  countries: ['countries'] as const,
} as const;
