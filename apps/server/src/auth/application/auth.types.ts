import { UserRole } from '@chess/shared';

import { User } from '@/auth/domain';

export interface AccessPayload {
  sub: string;
  email: string;
  username: string;
  role: UserRole;
  sid: string;
}

export interface RefreshPayload {
  sub: string;
  sid: string;
  fam: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface RefreshResult {
  accessToken: string;
  refreshToken?: string;
  user: User;
}
