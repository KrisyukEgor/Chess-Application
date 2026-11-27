import { CookieOptions, Response } from 'express';

import { REFRESH_COOKIE_NAME, REFRESH_TTL_MS } from '@/auth/application/auth.constants';

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: REFRESH_TTL_MS,
});

export class AuthCookies {
  public static setRefreshToken(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, cookieOptions());
  }

  public static clearRefreshToken(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  }
}
