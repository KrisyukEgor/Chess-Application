export const sessionKeys = {
  session: ['session'] as const,
  sessions: ['sessions'] as const,
} as const;

export const sessionKey = sessionKeys.session;
export const sessionsKey = sessionKeys.sessions;
