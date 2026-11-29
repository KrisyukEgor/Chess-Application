import type { AuthUserDto, SessionDto, UserRole } from '@chess/shared';

import { Session, User } from '@/auth/domain';

export class AuthPresenter {
  public static toUser(user: User): AuthUserDto {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role as UserRole,
      emailVerified: user.isEmailVerified,
    };
  }

  public static toSession(session: Session, currentSessionId: string): SessionDto {
    return {
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      lastUsedAt: session.lastUsedAt.toISOString(),
      userAgent: session.userAgent,
      current: session.id === currentSessionId,
    };
  }
}
