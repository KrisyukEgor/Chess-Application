import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';

import {
  BCRYPT_COST,
  BCRYPT_PREHASH,
  EMAIL_TOKEN_REPOSITORY,
  RESET_TOKEN_TTL_MS,
  USER_REPOSITORY,
  VERIFY_TOKEN_TTL_MS,
} from '@/auth/application/auth.constants';
import { AuthResult, RequestMeta } from '@/auth/application/auth.types';
import {
  EmailMessage,
  EmailTokenKind,
  IEmailTokenRepository,
} from '@/auth/application/email/email.ports';
import {
  emailTakenEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from '@/auth/application/email/email.templates';
import { EmailQueueService } from '@/auth/application/email/email-queue.service';
import { SessionService } from '@/auth/application/services/session.service';
import { TokenService } from '@/auth/application/services/token.service';
import { IUserRepository, User, UserId } from '@/auth/domain';
import { AppConfig } from '@/shared/config';

@Injectable()
export class AuthService {
  private readonly clientUrl: string;

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(EMAIL_TOKEN_REPOSITORY)
    private readonly emailTokenRepository: IEmailTokenRepository,
    @Inject(EmailQueueService)
    private readonly emailQueue: EmailQueueService,
    private readonly sessionService: SessionService,
    private readonly tokenService: TokenService,
    configService: ConfigService,
  ) {
    this.clientUrl = configService.get<AppConfig>('app')!.clientUrl;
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
      if (emailOwner.isEmailVerified) {
        await this.enqueueEmail(emailOwner.email, 'email-taken', emailTakenEmail());
      } else {
        const token = await this.issueEmailToken(emailOwner, 'verify', VERIFY_TOKEN_TTL_MS);
        await this.enqueueEmail(
          emailOwner.email,
          'verify',
          verificationEmail(this.clientUrl, token),
        );
      }
      return;
    }

    const user = User.create(
      email,
      input.username,
      await this.hashPassword(input.password),
      new Date(),
    );
    await this.userRepository.save(user);

    const token = await this.issueEmailToken(user, 'verify', VERIFY_TOKEN_TTL_MS);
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

    if (user.blockedReason) {
      throw new ForbiddenException({
        code: 'ACCOUNT_BLOCKED',
        message: `Учётная запись заблокирована: ${user.blockedReason}`,
      });
    }

    if (!user.isEmailVerified) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Подтвердите почту, чтобы войти',
      });
    }

    return this.sessionService.startSession(user, meta);
  }

  public async verifyEmail(token: string): Promise<void> {
    const record = await this.emailTokenRepository.findValid(this.tokenService.hashToken(token), 'verify');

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

    const token = await this.issueEmailToken(user, 'reset', RESET_TOKEN_TTL_MS);
    await this.enqueueEmail(user.email, 'reset', passwordResetEmail(this.clientUrl, token));
  }

  public async resetPassword(token: string, password: string): Promise<void> {
    const record = await this.emailTokenRepository.findValid(this.tokenService.hashToken(token), 'reset');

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
    await this.sessionService.logoutAll(user.id);

    await this.enqueueEmail(user.email, 'password-changed', passwordChangedEmail());
  }

  public async deleteAccount(userIdStr: string, password: string): Promise<void> {
    const userId = UserId.create(userIdStr);
    const user = await this.userRepository.findById(userId);

    if (!user || !(await this.verifyPassword(password, user.password))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Неверный пароль',
      });
    }

    await this.sessionService.logoutAll(user.id);
    await this.userRepository.deleteAccount(userId, user.email);
  }

  private async issueEmailToken(user: User, kind: EmailTokenKind, ttlMs: number): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();

    await this.emailTokenRepository.invalidate(user.id, kind, now);
    await this.emailTokenRepository.create({
      id: randomUUID(),
      userId: user.id,
      kind,
      tokenHash: this.tokenService.hashToken(token),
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
}
