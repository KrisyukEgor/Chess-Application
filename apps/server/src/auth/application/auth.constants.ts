export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');
export const EMAIL_TOKEN_REPOSITORY = Symbol('EMAIL_TOKEN_REPOSITORY');
export const EMAIL_OUTBOX_REPOSITORY = Symbol('EMAIL_OUTBOX_REPOSITORY');
export const MAILER = Symbol('MAILER');

export const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
export const UNVERIFIED_USER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const BCRYPT_COST = 12;
export const BCRYPT_PREHASH = true;

export const ACCESS_SESSION_CACHE_MS = 5_000;
export const SESSION_CACHE_MAX = 10_000;
export const REFRESH_REUSE_WINDOW_MS = 10_000;

export const EMAIL_POLL_INTERVAL_MS = 2_000;
export const EMAIL_BATCH_SIZE = 10;
export const EMAIL_MAX_ATTEMPTS = 5;
export const EMAIL_RETRY_BASE_MS = 5_000;
export const EMAIL_RATE_WINDOW_MINUTE_MS = 60_000;
export const EMAIL_RATE_WINDOW_HOUR_MS = 3_600_000;
export const EMAIL_RATE_PER_MINUTE = 1;
export const EMAIL_RATE_PER_HOUR = 3;
export const EMAIL_RATE_POSTPONE_MS = 60_000;

export const REFRESH_COOKIE_NAME = 'refreshToken';

