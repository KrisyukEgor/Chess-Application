export const roomKeys = {
  all: ['room'] as const,
  detail: (id: string) => ['room', id] as const,
} as const;

export const roomKey = roomKeys.detail;
