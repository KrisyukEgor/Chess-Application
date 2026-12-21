import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import {
  AuthCleanupService,
  AuthService,
  EMAIL_OUTBOX_REPOSITORY,
  EMAIL_TOKEN_REPOSITORY,
  EmailQueueService,
  MAILER,
  SESSION_REPOSITORY,
  SessionService,
  TestUsersSeedService,
  TokenService,
  USER_REPOSITORY,
} from '@/auth/application';
import {
  createMailer,
  PrismaEmailOutboxRepository,
  PrismaEmailTokenRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
} from '@/auth/infrastructure';
import { AuthController, HttpAuthGuard, WsAuthGuard } from '@/auth/presentation';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionService,
    TokenService,
    AuthCleanupService,
    TestUsersSeedService,
    EmailQueueService,
    HttpAuthGuard,
    WsAuthGuard,
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
    {
      provide: SESSION_REPOSITORY,
      useClass: PrismaSessionRepository,
    },
    {
      provide: EMAIL_TOKEN_REPOSITORY,
      useClass: PrismaEmailTokenRepository,
    },
    {
      provide: EMAIL_OUTBOX_REPOSITORY,
      useClass: PrismaEmailOutboxRepository,
    },
    {
      provide: MAILER,
      inject: [ConfigService],
      useFactory: createMailer,
    },
  ],
  exports: [
    AuthService,
    SessionService,
    HttpAuthGuard,
    WsAuthGuard,
    USER_REPOSITORY,
    SESSION_REPOSITORY,
  ],
})
export class AuthModule {}
