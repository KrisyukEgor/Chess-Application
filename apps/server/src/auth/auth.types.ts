import { UserRole } from '@chess/shared';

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
