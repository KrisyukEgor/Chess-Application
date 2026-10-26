import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';

import { USER_REPOSITORY } from '@/auth/application/auth.constants';
import { AuthTokens, AuthUserResponse, JwtPayload } from '@/auth/auth.types';
import { IUserRepository, User, UserId } from '@/auth/domain';
import { AppConfig } from '@/shared/config';

@Injectable()
export class AuthService {
  private readonly jwtConfig: AppConfig['jwt'];

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.jwtConfig = this.configService.get<AppConfig['jwt']>('app.jwt')!;
  }

  public async register(email: string, password: string): Promise<AuthTokens & { user: AuthUserResponse }> {
    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      throw new BadRequestException('User with this email already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = User.create(email, passwordHash);

    const tokens = await this.generateTokens(user.id, user.email, user.username);
    user.setRefreshToken(tokens.refreshToken);
    await this.userRepository.save(user);

    return {
      ...tokens,
      user: { id: user.id, email: user.email, username: user.username },
    };
  }

  public async login(email: string, password: string): Promise<AuthTokens & { user: AuthUserResponse }> {
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokens(user.id, user.email, user.username);
    user.setRefreshToken(tokens.refreshToken);
    await this.userRepository.save(user);

    return {
      ...tokens,
      user: { id: user.id, email: user.email, username: user.username },
    };
  }

  public async refresh(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.jwtConfig.refreshSecret,
      });

      const userId = UserId.create(payload.sub);
      const user = await this.userRepository.findById(userId);

      if (!user || user.refreshToken !== refreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const tokens = await this.generateTokens(user.id, user.email, user.username);
      user.setRefreshToken(tokens.refreshToken);
      await this.userRepository.save(user);

      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  public async verifyAccessToken(token: string): Promise<JwtPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.jwtConfig.accessSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  public async logout(userIdStr: string): Promise<void> {
    try {
      const userId = UserId.create(userIdStr);
      const user = await this.userRepository.findById(userId);

      if (user) {
        user.clearRefreshToken();
        await this.userRepository.save(user);
      }
    } catch {}
  }

  private async generateTokens(userId: string, email: string, username: string): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: userId, email, username };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.jwtConfig.accessSecret,
        expiresIn: this.jwtConfig.accessExpiresIn as unknown as number,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.jwtConfig.refreshSecret,
        expiresIn: this.jwtConfig.refreshExpiresIn as unknown as number,
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
