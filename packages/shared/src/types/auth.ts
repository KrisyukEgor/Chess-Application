export type UserRole = 'player' | 'admin';

export interface AuthUserDto {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  emailVerified: boolean;
}

export interface RegisterRequestDto {
  email: string;
  username: string;
  password: string;
  consent: boolean;
}

export interface LoginRequestDto {
  login: string;
  password: string;
}

export interface VerifyEmailRequestDto {
  token: string;
}

export interface ForgotPasswordRequestDto {
  email: string;
}

export interface ResetPasswordRequestDto {
  token: string;
  password: string;
}

export interface DeleteAccountRequestDto {
  password: string;
}

export interface AuthResponseDto {
  accessToken: string;
  user: AuthUserDto;
}

export interface SessionDto {
  id: string;
  createdAt: string;
  lastUsedAt: string;
  userAgent?: string;
  current: boolean;
}

export interface SessionsResponseDto {
  sessions: SessionDto[];
}

export interface ApiErrorDto {
  code: string;
  message: string;
  requestId: string;
}
