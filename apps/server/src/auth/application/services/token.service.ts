import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, timingSafeEqual } from 'crypto';

import { AccessPayload, RefreshPayload } from '@/auth/application/auth.types';
import { User } from '@/auth/domain';
import { AppConfig } from '@/shared/config';

@Injectable()
export class TokenService {
  private readonly jwtConfig: AppConfig['jwt'];

  constructor(
    private readonly jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.jwtConfig = configService.get<AppConfig>('app')!.jwt;
  }

  public async issueAccessToken(user: User, sessionId: string): Promise<string> {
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

  public async issueRefreshToken(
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

  public async verifyAccessToken(token: string): Promise<AccessPayload> {
    try {
      return await this.jwtService.verifyAsync<AccessPayload>(token, {
        secret: this.jwtConfig.accessSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_ACCESS_TOKEN',
        message: 'Требуется вход',
      });
    }
  }

  public async verifyRefreshToken(token: string): Promise<RefreshPayload> {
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

  public hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  public matchesHash(token: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hashToken(token));
    const expected = Buffer.from(expectedHash);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
