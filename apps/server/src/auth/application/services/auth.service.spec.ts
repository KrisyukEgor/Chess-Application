jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));

import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';

import {
  EmailMessage,
  EmailTokenKind,
  EmailTokenRecord,
  IEmailTokenRepository,
} from '@/auth/application';
import { EmailQueueService } from '@/auth/application/email/email-queue.service';
import { AuthService } from '@/auth/application/services/auth.service';
import { SessionService } from '@/auth/application/services/session.service';
import { TokenService } from '@/auth/application/services/token.service';
import { ISessionRepository, IUserRepository, Session, User, UserId } from '@/auth/domain';

const PASSWORD = 'Passw0rd123';
const ACCESS_SECRET = 'test-access';
const REFRESH_SECRET = 'test-refresh';
const SESSION_CACHE_MAX = 10_000;

function prehash(password: string): string {
  return createHash('sha256').update(password).digest('base64');
}

function makeUser({
  verified = true,
  blockedReason,
}: { verified?: boolean; blockedReason?: string } = {}): User {
  const now = new Date();

  return User.restore(UserId.create(randomUUID()), {
    email: 'player@example.com',
    username: 'player',
    usernameNormalized: 'player',
    passwordHash: bcrypt.hashSync(prehash(PASSWORD), 4),
    role: 'player',
    consentAt: now,
    emailVerifiedAt: verified ? now : undefined,
    blockedReason,
    created_at: now,
    updated_at: now,
  });
}

class InMemoryUserRepository implements IUserRepository {
  public readonly users = new Map<string, User>();
  public readonly deletions: Array<{ id: string; email: string }> = [];

  public async findById(id: UserId): Promise<User | null> {
    return this.users.get(id.value) ?? null;
  }

  public async findByEmail(email: string): Promise<User | null> {
    return (
      [...this.users.values()].find((user) => user.email === User.normalizeEmail(email)) ?? null
    );
  }

  public async findByUsernameNormalized(username: string): Promise<User | null> {
    return (
      [...this.users.values()].find(
        (user) => user.usernameNormalized === User.normalizeUsername(username),
      ) ?? null
    );
  }

  public async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }

  public async deleteAccount(id: UserId, email: string): Promise<void> {
    this.deletions.push({ id: id.value, email });
    this.users.delete(id.value);
  }

  public async deleteExpiredUnverified(): Promise<number> {
    return 0;
  }
}

class InMemorySessionRepository implements ISessionRepository {
  public readonly sessions = new Map<string, Session>();

  public async findById(id: string): Promise<Session | null> {
    return this.sessions.get(id) ?? null;
  }

  public async findActiveByUserId(userId: string): Promise<Session[]> {
    return [...this.sessions.values()].filter(
      (session) => session.userId === userId && session.isActive() && !session.usedAt,
    );
  }

  public async save(session: Session): Promise<void> {
    this.sessions.set(session.id, session);
  }

  public async consume(id: string, at: Date): Promise<boolean> {
    const session = this.sessions.get(id);
    if (!session || session.usedAt || session.revokedAt) {
      return false;
    }

    session.markUsed(at);
    return true;
  }

  public async revokeFamily(familyId: string, at: Date): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.familyId === familyId) {
        session.revoke(at);
      }
    }
  }

  public async revokeAllForUser(userId: string, at: Date): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.userId === userId) {
        session.revoke(at);
      }
    }
  }
}

class InMemoryEmailTokenRepository implements IEmailTokenRepository {
  public readonly records: EmailTokenRecord[] = [];

  public async create(record: Omit<EmailTokenRecord, 'consumedAt'>): Promise<void> {
    this.records.push(record);
  }

  public async findValid(
    tokenHash: string,
    kind: EmailTokenKind,
  ): Promise<EmailTokenRecord | null> {
    return (
      this.records.find(
        (record) => record.tokenHash === tokenHash && record.kind === kind && !record.consumedAt,
      ) ?? null
    );
  }

  public async consume(id: string, at: Date): Promise<void> {
    const record = this.records.find((item) => item.id === id);
    if (record) {
      record.consumedAt = at;
    }
  }

  public async invalidate(userId: string, kind: EmailTokenKind, at: Date): Promise<void> {
    for (const record of this.records) {
      if (record.userId === userId && record.kind === kind && !record.consumedAt) {
        record.consumedAt = at;
      }
    }
  }
}

class RecordingEmailQueue {
  public readonly messages: EmailMessage[] = [];

  public async enqueue(message: EmailMessage): Promise<void> {
    this.messages.push(message);
  }
}

class FakeJwtService {
  public async signAsync(
    payload: object,
    options: { secret: string; expiresIn: string },
  ): Promise<string> {
    return Buffer.from(JSON.stringify({ payload, secret: options.secret })).toString('base64url');
  }

  public async verifyAsync<T>(token: string, options: { secret: string }): Promise<T> {
    const decoded = JSON.parse(Buffer.from(token, 'base64url').toString()) as {
      payload: T;
      secret: string;
    };

    if (decoded.secret !== options.secret) {
      throw new Error('invalid signature');
    }

    return decoded.payload;
  }
}

function configService(): ConfigService {
  const app = {
    jwt: {
      accessSecret: ACCESS_SECRET,
      refreshSecret: REFRESH_SECRET,
      accessExpiresIn: '15m',
      refreshExpiresIn: '30d',
    },
    clientUrl: 'http://localhost:5173',
  };

  return { get: () => app } as unknown as ConfigService;
}

describe('AuthService', () => {
  let users: InMemoryUserRepository;
  let sessions: InMemorySessionRepository;
  let emailTokens: InMemoryEmailTokenRepository;
  let emailQueue: RecordingEmailQueue;
  let sessionService: SessionService;
  let service: AuthService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    sessions = new InMemorySessionRepository();
    emailTokens = new InMemoryEmailTokenRepository();
    emailQueue = new RecordingEmailQueue();
    const config = configService();
    const tokenService = new TokenService(
      new FakeJwtService() as unknown as JwtService,
      config,
    );
    sessionService = new SessionService(users, sessions, tokenService);
    service = new AuthService(
      users,
      emailTokens,
      emailQueue as unknown as EmailQueueService,
      sessionService,
      tokenService,
      config,
    );
  });

  it('блокировка важнее неподтверждённой почты для верного пароля', async () => {
    await users.save(makeUser({ verified: false, blockedReason: 'Нарушение правил' }));

    const error = await service.login('player', PASSWORD, {}).catch((reason) => reason);

    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: 'ACCOUNT_BLOCKED',
    });
  });

  it('повторная регистрация неподтверждённой почты отправляет новую ссылку, а не письмо о занятости', async () => {
    await users.save(makeUser({ verified: false }));

    await service.register({
      email: 'player@example.com',
      username: 'new_player',
      password: PASSWORD,
    });

    expect(emailQueue.messages).toHaveLength(1);
    expect(emailQueue.messages[0]).toMatchObject({ kind: 'verify', to: 'player@example.com' });
    expect(emailTokens.records).toHaveLength(1);
  });

  it('повторная регистрация подтверждённой почты отправляет письмо о занятости', async () => {
    await users.save(makeUser());

    await service.register({
      email: 'player@example.com',
      username: 'new_player',
      password: PASSWORD,
    });

    expect(emailQueue.messages).toHaveLength(1);
    expect(emailQueue.messages[0]).toMatchObject({ kind: 'email-taken' });
    expect(emailTokens.records).toHaveLength(0);
  });

  it('параллельный refresh вращает сессию один раз, второй запрос получает только access', async () => {
    await users.save(makeUser());
    const login = await service.login('player@example.com', PASSWORD, {});

    const [first, second] = await Promise.all([
      sessionService.refresh(login.refreshToken, {}),
      sessionService.refresh(login.refreshToken, {}),
    ]);

    const refreshTokens = [first.refreshToken, second.refreshToken].filter(Boolean);
    expect(refreshTokens).toHaveLength(1);
    expect(first.accessToken).toBeDefined();
    expect(second.accessToken).toBeDefined();
  });

  it('повтор refresh после 10 секунд отзывает всю семью', async () => {
    await users.save(makeUser());
    const login = await service.login('player@example.com', PASSWORD, {});
    const [oldSession] = [...sessions.sessions.values()];

    await sessionService.refresh(login.refreshToken, {});
    oldSession.markUsed(new Date(Date.now() - 20_000));

    const error = await sessionService.refresh(login.refreshToken, {}).catch((reason) => reason);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toMatchObject({
      code: 'REFRESH_TOKEN_REUSED',
    });
    expect([...sessions.sessions.values()].every((session) => session.revokedAt)).toBe(true);
  });

  it('удаление учётки отклоняет неверный пароль и не трогает данные', async () => {
    const user = makeUser();
    await users.save(user);

    const error = await service.deleteAccount(user.id, 'wrong-password').catch((reason) => reason);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(users.users.has(user.id)).toBe(true);
    expect(users.deletions).toHaveLength(0);
  });

  it('удаление учётки отзывает сессии и передаёт id с почтой в репозиторий', async () => {
    const user = makeUser();
    await users.save(user);
    const login = await service.login('player', PASSWORD, {});

    await service.deleteAccount(user.id, PASSWORD);

    expect(users.users.has(user.id)).toBe(false);
    expect(users.deletions).toEqual([{ id: user.id, email: user.email }]);
    expect([...sessions.sessions.values()].every((session) => session.revokedAt)).toBe(true);
    expect(login.accessToken).toBeDefined();
  });

  it('кэш проверки сессий не растёт бесконечно', () => {
    const internals = sessionService as unknown as {
      sessionCache: Map<string, unknown>;
      rememberSession: (id: string, active: boolean) => void;
    };

    for (let index = 0; index < SESSION_CACHE_MAX + 5; index += 1) {
      internals.rememberSession(`session-${index}`, true);
    }

    expect(internals.sessionCache.size).toBe(SESSION_CACHE_MAX);
  });
});
