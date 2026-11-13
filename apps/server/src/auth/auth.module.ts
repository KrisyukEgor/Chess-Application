import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import {
  EMAIL_OUTBOX_REPOSITORY,
  EMAIL_TOKEN_REPOSITORY,
  MAILER,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
} from '@/auth/application';
import { AuthCleanupService } from '@/auth/application/auth-cleanup.service';
import { EmailQueueService } from '@/auth/application/email-queue.service';
import { AuthService } from '@/auth/auth.service';
import {
  PrismaEmailOutboxRepository,
  PrismaEmailTokenRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
} from '@/auth/infrastructure';
import { createMailer } from '@/auth/infrastructure/mailer.factory';
import { AuthController } from '@/auth/presentation';
import { HttpAuthGuard } from '@/auth/presentation/guards/http-auth.guard';
import { WsAuthGuard } from '@/auth/presentation/guards/ws-auth.guard';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthCleanupService,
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
  exports: [AuthService, HttpAuthGuard, WsAuthGuard],
})
export class AuthModule {}
