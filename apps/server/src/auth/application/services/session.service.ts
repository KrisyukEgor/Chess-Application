import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'crypto';

import {
  ACCESS_SESSION_CACHE_MS,
  REFRESH_REUSE_WINDOW_MS,
  REFRESH_TTL_MS,
  SESSION_CACHE_MAX,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
} from '@/auth/application/auth.constants';
import {
  AccessPayload,
  AuthResult,
  RefreshPayload,
  RefreshResult,
  RequestMeta,
} from '@/auth/application/auth.types';
import { TokenService } from '@/auth/application/services/token.service';
import { ISessionRepository, IUserRepository, Session, User, UserId } from '@/auth/domain';

@Injectable()
export class SessionService {
  private readonly sessionCache = new Map<string, { active: boolean; checkedAt: number }>();

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    private readonly tokenService: TokenService,
  ) {}

  public async startSession(
    user: User,
    meta: RequestMeta,
    familyId: string = randomUUID(),
  ): Promise<AuthResult> {
    const sessionId = randomUUID();
    const refreshToken = await this.tokenService.issueRefreshToken(user.id, sessionId, familyId);
    const accessToken = await this.tokenService.issueAccessToken(user, sessionId);
    const now = new Date();

    const session = Session.create(sessionId, {
      userId: user.id,
      familyId,
      refreshTokenHash: this.tokenService.hashToken(refreshToken),
      userAgent: meta.userAgent?.slice(0, 255),
      ip: meta.ip,
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
    });
    await this.sessionRepository.save(session);
    this.rememberSession(sessionId, true);

    return { accessToken, refreshToken, user };
  }

  public async refresh(refreshToken: string, meta: RequestMeta): Promise<RefreshResult> {
    const payload = await this.tokenService.verifyRefreshToken(refreshToken);
    const now = new Date();
    let session = await this.sessionRepository.findById(payload.sid);

    if (!this.isRefreshSessionValid(session, payload, refreshToken, now)) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Сессия недействительна',
      });
    }

    const user = await this.getVerifiedUser(payload.sub);

    if (session.usedAt) {
      return this.reuseSession(session, user, now);
    }

    if (!(await this.sessionRepository.consume(session.id, now))) {
      session = await this.sessionRepository.findById(payload.sid);

      if (!this.isRefreshSessionValid(session, payload, refreshToken, now) || !session.usedAt) {
        throw new UnauthorizedException({
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Сессия недействительна',
        });
      }

      return this.reuseSession(session, user, now);
    }

    return this.startSession(user, meta, session.familyId);
  }

  public async logout(sessionId: string): Promise<void> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      return;
    }

    session.revoke();
    await this.sessionRepository.save(session);
    this.rememberSession(sessionId, false);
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
    this.rememberSession(sessionId, false);
  }

  public async listSessions(userId: string): Promise<Session[]> {
    return this.sessionRepository.findActiveByUserId(userId);
  }

  public async verifyAccessToken(token: string): Promise<AccessPayload> {
    const payload = await this.tokenService.verifyAccessToken(token);

    if (!(await this.isSessionActive(payload.sid))) {
      throw new UnauthorizedException({
        code: 'SESSION_REVOKED',
        message: 'Сессия завершена',
      });
    }

    return payload;
  }

  private async isSessionActive(sessionId: string): Promise<boolean> {
    const cached = this.sessionCache.get(sessionId);
    if (cached && Date.now() - cached.checkedAt < ACCESS_SESSION_CACHE_MS) {
      return cached.active;
    }

    const session = await this.sessionRepository.findById(sessionId);
    const active = Boolean(session?.isActive());
    this.rememberSession(sessionId, active);
    return active;
  }

  private rememberSession(sessionId: string, active: boolean): void {
    if (this.sessionCache.size >= SESSION_CACHE_MAX) {
      const oldest = this.sessionCache.keys().next().value;
      if (oldest) {
        this.sessionCache.delete(oldest);
      }
    }

    this.sessionCache.set(sessionId, { active, checkedAt: Date.now() });
  }

  private isRefreshSessionValid(
    session: Session | null,
    payload: RefreshPayload,
    refreshToken: string,
    now: Date,
  ): session is Session {
    return Boolean(
      session &&
        session.userId === payload.sub &&
        session.familyId === payload.fam &&
        session.isActive(now) &&
        this.tokenService.matchesHash(refreshToken, session.refreshTokenHash),
    );
  }

  private async reuseSession(
    session: Session,
    user: User,
    now: Date,
  ): Promise<RefreshResult> {
    if (now.getTime() - session.usedAt!.getTime() > REFRESH_REUSE_WINDOW_MS) {
      await this.sessionRepository.revokeFamily(session.familyId, now);
      this.sessionCache.clear();
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Сессия отозвана',
      });
    }

    const accessToken = await this.tokenService.issueAccessToken(user, session.id);
    return { accessToken, user };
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
}
