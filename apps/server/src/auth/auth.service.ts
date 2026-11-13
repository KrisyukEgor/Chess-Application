import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto';

import {
  EMAIL_TOKEN_REPOSITORY,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
} from '@/auth/application/auth.constants';
import {
  EmailMessage,
  EmailTokenKind,
  IEmailTokenRepository,
} from '@/auth/application/email.ports';
import {
  emailTakenEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from '@/auth/application/email.templates';
import { EmailQueueService } from '@/auth/application/email-queue.service';
import { AccessPayload, RefreshPayload } from '@/auth/auth.types';
import { ISessionRepository, IUserRepository, Session, User, UserId } from '@/auth/domain';
import { AppConfig } from '@/shared/config';

const ACCESS_SESSION_CACHE_MS = 5_000;
const REFRESH_REUSE_WINDOW_MS = 10_000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const BCRYPT_COST = 12;
const BCRYPT_PREHASH = true;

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

@Injectable()
export class AuthService {
  private readonly jwtConfig: AppConfig['jwt'];
  private readonly clientUrl: string;
  private readonly sessionCache = new Map<string, { active: boolean; checkedAt: number }>();

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    @Inject(EMAIL_TOKEN_REPOSITORY)
    private readonly emailTokenRepository: IEmailTokenRepository,
    @Inject(EmailQueueService)
    private readonly emailQueue: EmailQueueService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    const config = this.configService.get<AppConfig>('app')!;
    this.jwtConfig = config.jwt;
    this.clientUrl = config.clientUrl;
  }

  public async register(input: {
    email: string;
    username: string;
    password: string;
  }): Promise<void> {
    const normalizedUsername = User.normalizeUsername(input.username);
    const usernameOwner = await this.userRepository.findByUsernameNormalized(normalizedUsername);

    if (usernameOwner) {
      throw new ConflictException({
        code: 'USERNAME_TAKEN',
        message: 'Это имя уже занято',
      });
    }

    const email = User.normalizeEmail(input.email);
    const emailOwner = await this.userRepository.findByEmail(email);

    if (emailOwner) {
      await this.enqueueEmail(email, 'email-taken', emailTakenEmail());
      return;
    }

    const user = User.create(
      email,
      input.username,
      await this.hashPassword(input.password),
      new Date(),
    );
    await this.userRepository.save(user);

    const token = await this.issueEmailToken(user, 'verify', VERIFY_TTL_MS);
    await this.enqueueEmail(user.email, 'verify', verificationEmail(this.clientUrl, token));
  }

  public async login(login: string, password: string, meta: RequestMeta): Promise<AuthResult> {
    const value = login.trim();
    const user = value.includes('@')
      ? await this.userRepository.findByEmail(value)
      : await this.userRepository.findByUsernameNormalized(value);

    if (!user || !(await this.verifyPassword(password, user.password))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Неверная почта или пароль',
      });
    }

    if (!user.isEmailVerified) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Подтвердите почту, чтобы войти',
      });
    }

    if (user.blockedReason) {
      throw new ForbiddenException({
        code: 'ACCOUNT_BLOCKED',
        message: `Учётная запись заблокирована: ${user.blockedReason}`,
      });
    }

    return this.createSession(user, meta);
  }

  public async refresh(refreshToken: string, meta: RequestMeta): Promise<RefreshResult> {
    const payload = await this.verifyRefreshToken(refreshToken);
    const now = new Date();
    const session = await this.sessionRepository.findById(payload.sid);

    if (
      !session ||
      session.userId !== payload.sub ||
      session.familyId !== payload.fam ||
      !session.isActive(now) ||
      !this.matchesHash(refreshToken, session.refreshTokenHash)
    ) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Сессия недействительна',
      });
    }

    const user = await this.getVerifiedUser(payload.sub);
    const accessToken = await this.issueAccessToken(user, session.id);

    if (session.usedAt) {
      const reusedWithinWindow =
        now.getTime() - session.usedAt.getTime() <= REFRESH_REUSE_WINDOW_MS;

      if (reusedWithinWindow) {
        return { accessToken, user };
      }

      await this.sessionRepository.revokeFamily(session.familyId, now);
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Сессия отозвана',
      });
    }

    session.markUsed(now);
    await this.sessionRepository.save(session);

    const result = await this.createSession(user, meta, session.familyId);
    return result;
  }

  public async verifyEmail(token: string): Promise<void> {
    const record = await this.emailTokenRepository.findValid(this.hashToken(token), 'verify');

    if (!record) {
      throw new BadRequestException({
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'Ссылка недействительна или истекла',
      });
    }

    const user = await this.userRepository.findById(UserId.create(record.userId));
    if (!user) {
      throw new BadRequestException({
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'Ссылка недействительна или истекла',
      });
    }

    if (!user.isEmailVerified) {
      user.verifyEmail();
      await this.userRepository.save(user);
    }
    await this.emailTokenRepository.consume(record.id, new Date());
  }

  public async requestPasswordReset(email: string): Promise<void> {
    const user = await this.userRepository.findByEmail(email);

    if (!user?.isEmailVerified) {
      return;
    }

    const token = await this.issueEmailToken(user, 'reset', RESET_TTL_MS);
    await this.enqueueEmail(user.email, 'reset', passwordResetEmail(this.clientUrl, token));
  }

  public async resetPassword(token: string, password: string): Promise<void> {
    const record = await this.emailTokenRepository.findValid(this.hashToken(token), 'reset');

    if (!record) {
      throw new BadRequestException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Ссылка недействительна или истекла',
      });
    }

    const user = await this.userRepository.findById(UserId.create(record.userId));
    if (!user) {
      throw new BadRequestException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Ссылка недействительна или истекла',
      });
    }

    user.changePassword(await this.hashPassword(password));
    await this.userRepository.save(user);
    await this.emailTokenRepository.consume(record.id, new Date());
    await this.sessionRepository.revokeAllForUser(user.id, new Date());
    this.sessionCache.clear();

    await this.enqueueEmail(user.email, 'password-changed', passwordChangedEmail());
  }

  public async logout(sessionId: string): Promise<void> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      return;
    }

    session.revoke();
    await this.sessionRepository.save(session);
    this.sessionCache.set(sessionId, { active: false, checkedAt: Date.now() });
  }

  public async logoutAll(userId: string): Promise<void> {
    await this.sessionRepository.revokeAllForUser(userId, new Date());
    this.sessionCache.clear();
  }

  public async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session || session.userId !== userId) {
      return;
    }

    session.revoke();
    await this.sessionRepository.save(session);
    this.sessionCache.set(sessionId, { active: false, checkedAt: Date.now() });
  }

  public async listSessions(userId: string): Promise<Session[]> {
    return this.sessionRepository.findActiveByUserId(userId);
  }

  public async verifyAccessToken(token: string): Promise<AccessPayload> {
    let payload: AccessPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessPayload>(token, {
        secret: this.jwtConfig.accessSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_ACCESS_TOKEN',
        message: 'Требуется вход',
      });
    }

    if (!(await this.isSessionActive(payload.sid))) {
      throw new UnauthorizedException({
        code: 'SESSION_REVOKED',
        message: 'Сессия завершена',
      });
    }

    return payload;
  }

  private async createSession(
    user: User,
    meta: RequestMeta,
    familyId: string = randomUUID(),
  ): Promise<AuthResult> {
    const sessionId = randomUUID();
    const refreshToken = await this.issueRefreshToken(user.id, sessionId, familyId);
    const accessToken = await this.issueAccessToken(user, sessionId);
    const now = new Date();

    const session = Session.create(sessionId, {
      userId: user.id,
      familyId,
      refreshTokenHash: this.hashToken(refreshToken),
      userAgent: meta.userAgent?.slice(0, 255),
      ip: meta.ip,
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
    });
    await this.sessionRepository.save(session);
    this.sessionCache.set(sessionId, { active: true, checkedAt: Date.now() });

    return { accessToken, refreshToken, user };
  }

  private async issueEmailToken(user: User, kind: EmailTokenKind, ttlMs: number): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();

    await this.emailTokenRepository.invalidate(user.id, kind, now);
    await this.emailTokenRepository.create({
      id: randomUUID(),
      userId: user.id,
      kind,
      tokenHash: this.hashToken(token),
      expiresAt: new Date(now.getTime() + ttlMs),
    });

    return token;
  }

  private async enqueueEmail(
    to: string,
    kind: string,
    content: { subject: string; body: string },
  ): Promise<void> {
    const message: EmailMessage = { to, kind, ...content };
    await this.emailQueue.enqueue(message);
  }

  private async isSessionActive(sessionId: string): Promise<boolean> {
    const cached = this.sessionCache.get(sessionId);
    if (cached && Date.now() - cached.checkedAt < ACCESS_SESSION_CACHE_MS) {
      return cached.active;
    }

    const session = await this.sessionRepository.findById(sessionId);
    const active = Boolean(session?.isActive());
    this.sessionCache.set(sessionId, { active, checkedAt: Date.now() });
    return active;
  }

  private async getVerifiedUser(userId: string): Promise<User> {
    const user = await this.userRepository.findById(UserId.create(userId));
    if (!user || !user.isEmailVerified) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Сессия недействительна',
      });
    }
    return user;
  }

  private async verifyRefreshToken(token: string): Promise<RefreshPayload> {
    try {
      return await this.jwtService.verifyAsync<RefreshPayload>(token, {
        secret: this.jwtConfig.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Сессия недействительна',
      });
    }
  }

  private async issueAccessToken(user: User, sessionId: string): Promise<string> {
    const payload: AccessPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      sid: sessionId,
    };

    return this.jwtService.signAsync(payload, {
      secret: this.jwtConfig.accessSecret,
      expiresIn: this.jwtConfig.accessExpiresIn as never,
    });
  }

  private async issueRefreshToken(
    userId: string,
    sessionId: string,
    familyId: string,
  ): Promise<string> {
    const payload: RefreshPayload = { sub: userId, sid: sessionId, fam: familyId };

    return this.jwtService.signAsync(payload, {
      secret: this.jwtConfig.refreshSecret,
      expiresIn: this.jwtConfig.refreshExpiresIn as never,
    });
  }

  private async hashPassword(password: string): Promise<string> {
    const input = BCRYPT_PREHASH ? this.prehash(password) : password;
    return bcrypt.hash(input, BCRYPT_COST);
  }

  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    const input = BCRYPT_PREHASH ? this.prehash(password) : password;
    return bcrypt.compare(input, hash);
  }

  private prehash(password: string): string {
    return createHash('sha256').update(password).digest('base64');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private matchesHash(token: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hashToken(token));
    const expected = Buffer.from(expectedHash);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
