import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';

import { AuthService } from '@/auth/auth.service';
import { CurrentUser, UseAuth } from '@/auth/presentation/decorators';
import { AuthCookies } from '@/auth/presentation/auth.cookies';
import { LoginDto, RegisterDto } from '@/auth/presentation/dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  public async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken, user } = await this.authService.register(
      body.email,
      body.password,
    );

    AuthCookies.setRefreshToken(res, refreshToken);

    return { accessToken, user };
  }

  @Post('login')
  public async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken, user } = await this.authService.login(
      body.email,
      body.password,
    );

    AuthCookies.setRefreshToken(res, refreshToken);

    return { accessToken, user };
  }

  @Post('refresh')
  public async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      throw new UnauthorizedException('No refresh token in cookies');
    }

    const tokens = await this.authService.refresh(refreshToken);
    AuthCookies.setRefreshToken(res, tokens.refreshToken);

    return { accessToken: tokens.accessToken };
  }

  @Post('logout')
  @UseAuth()
  public async logout(
    @CurrentUser('sub') userId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logout(userId);
    AuthCookies.clearRefreshToken(res);

    return { success: true };
  }
}


