export const gameKeys = {
  all: ['game'] as const,
  detail: (id: string) => ['game', id] as const,
} as const;

export const gameKey = gameKeys.detail;
