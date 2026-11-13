import { CookieOptions, Response } from 'express';

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: REFRESH_COOKIE_TTL_MS,
});

export class AuthCookies {
  public static setRefreshToken(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, cookieOptions());
  }

  public static clearRefreshToken(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  }
}
