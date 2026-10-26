import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { USER_REPOSITORY } from '@/auth/application';
import { AuthService } from '@/auth/auth.service';
import { HttpAuthGuard } from '@/auth/presentation/guards/http-auth.guard';
import { WsAuthGuard } from '@/auth/presentation/guards/ws-auth.guard';
import { InMemoryUserRepository } from '@/auth/infrastructure';
import { AuthController } from '@/auth/presentation';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    HttpAuthGuard,
    WsAuthGuard,
    {
      provide: USER_REPOSITORY,
      useClass: InMemoryUserRepository,
    },
  ],
  exports: [AuthService, HttpAuthGuard, WsAuthGuard],
})
export class AuthModule {}
