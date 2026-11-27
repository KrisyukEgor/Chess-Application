import type { AuthResponseDto, SessionsResponseDto } from '@chess/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';

import { AuthService, RequestMeta, SessionService } from '@/auth/application';
import { AuthCookies } from '@/auth/presentation/auth.cookies';
import { AuthPresenter } from '@/auth/presentation/auth.presenter';
import { CurrentUser, UseAuth } from '@/auth/presentation/decorators';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from '@/auth/presentation/dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Post('register')
  @HttpCode(201)
  public async register(@Body() body: RegisterDto): Promise<{ success: boolean }> {
    await this.authService.register({
      email: body.email,
      username: body.username,
      password: body.password,
    });

    return { success: true };
  }

  @Post('login')
  @HttpCode(200)
  public async login(
    @Body() body: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const { accessToken, refreshToken, user } = await this.authService.login(
      body.login,
      body.password,
      this.requestMeta(req),
    );

    AuthCookies.setRefreshToken(res, refreshToken);

    return { accessToken, user: AuthPresenter.toUser(user) };
  }

  @Post('refresh')
  @HttpCode(200)
  public async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    if (!refreshToken) {
      throw new UnauthorizedException({
        code: 'NO_REFRESH_TOKEN',
        message: 'Требуется вход',
      });
    }

    const result = await this.sessionService.refresh(refreshToken, this.requestMeta(req));
    if (result.refreshToken) {
      AuthCookies.setRefreshToken(res, result.refreshToken);
    }

    return { accessToken: result.accessToken, user: AuthPresenter.toUser(result.user) };
  }

  @Post('verify-email')
  @HttpCode(200)
  public async verifyEmail(@Body() body: VerifyEmailDto): Promise<{ success: boolean }> {
    await this.authService.verifyEmail(body.token);
    return { success: true };
  }

  @Post('password/forgot')
  @HttpCode(200)
  public async forgotPassword(@Body() body: ForgotPasswordDto): Promise<{ success: boolean }> {
    await this.authService.requestPasswordReset(body.email);
    return { success: true };
  }

  @Post('password/reset')
  @HttpCode(200)
  public async resetPassword(@Body() body: ResetPasswordDto): Promise<{ success: boolean }> {
    await this.authService.resetPassword(body.token, body.password);
    return { success: true };
  }

  @Get('sessions')
  @UseAuth()
  public async sessions(
    @CurrentUser('sub') userId: string,
    @CurrentUser('sid') sessionId: string,
  ): Promise<SessionsResponseDto> {
    const sessions = await this.sessionService.listSessions(userId);

    return {
      sessions: sessions.map((session) => AuthPresenter.toSession(session, sessionId)),
    };
  }

  @Delete('sessions/:id')
  @UseAuth()
  @HttpCode(200)
  public async revokeSession(
    @CurrentUser('sub') userId: string,
    @Param('id') sessionId: string,
  ): Promise<{ success: boolean }> {
    await this.sessionService.revokeSession(userId, sessionId);
    return { success: true };
  }

  @Post('logout')
  @UseAuth()
  @HttpCode(200)
  public async logout(
    @CurrentUser('sid') sessionId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    await this.sessionService.logout(sessionId);
    AuthCookies.clearRefreshToken(res);
    return { success: true };
  }

  @Post('logout-all')
  @UseAuth()
  @HttpCode(200)
  public async logoutAll(
    @CurrentUser('sub') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    await this.sessionService.logoutAll(userId);
    AuthCookies.clearRefreshToken(res);
    return { success: true };
  }

  private requestMeta(req: Request): RequestMeta {
    return {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    };
  }
}
