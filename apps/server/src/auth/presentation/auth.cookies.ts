import { CookieOptions, Response } from 'express';

import { appConfig } from '@/shared/config';

const REFRESH_COOKIE_NAME = 'refreshToken';

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: appConfig().isProduction,
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export class AuthCookies {
  public static setRefreshToken(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, COOKIE_OPTIONS);
  }

  public static clearRefreshToken(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME);
  }
}
