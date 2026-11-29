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
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';

import { AuthService, RequestMeta, SessionService } from '@/auth/application';
import { AuthCookies } from '@/auth/presentation/auth.cookies';
import { AuthPresenter } from '@/auth/presentation/auth.presenter';
import { CurrentUser, UseAuth } from '@/auth/presentation/decorators';
import {
  DeleteAccountDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from '@/auth/presentation/dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Регистрация учётной записи' })
  @ApiOkResponse({ description: 'Письмо подтверждения отправлено' })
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
  @ApiOperation({ summary: 'Вход по почте или имени' })
  @ApiOkResponse({ description: 'Access-токен и профиль пользователя' })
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
  @ApiOperation({ summary: 'Обновление access-токена' })
  @ApiOkResponse({ description: 'Новый access-токен' })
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
  @ApiOperation({ summary: 'Подтверждение почты' })
  @ApiOkResponse({ description: 'Почта подтверждена' })
  @HttpCode(200)
  public async verifyEmail(@Body() body: VerifyEmailDto): Promise<{ success: boolean }> {
    await this.authService.verifyEmail(body.token);
    return { success: true };
  }

  @Post('password/forgot')
  @ApiOperation({ summary: 'Запрос сброса пароля' })
  @ApiOkResponse({ description: 'Письмо со ссылкой отправлено' })
  @HttpCode(200)
  public async forgotPassword(@Body() body: ForgotPasswordDto): Promise<{ success: boolean }> {
    await this.authService.requestPasswordReset(body.email);
    return { success: true };
  }

  @Post('password/reset')
  @ApiOperation({ summary: 'Сброс пароля по токену' })
  @ApiOkResponse({ description: 'Пароль изменён' })
  @HttpCode(200)
  public async resetPassword(@Body() body: ResetPasswordDto): Promise<{ success: boolean }> {
    await this.authService.resetPassword(body.token, body.password);
    return { success: true };
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Активные сессии пользователя' })
  @ApiOkResponse({ description: 'Список сессий' })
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
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Отзыв одной сессии' })
  @ApiOkResponse({ description: 'Сессия отозвана' })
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
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Выход из текущей сессии' })
  @ApiOkResponse({ description: 'Сессия завершена' })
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
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Выход из всех сессий' })
  @ApiOkResponse({ description: 'Все сессии завершены' })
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

  @Delete('account')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удаление учётной записи с подтверждением пароля' })
  @ApiOkResponse({ description: 'Учётная запись удалена' })
  @UseAuth()
  @HttpCode(200)
  public async deleteAccount(
    @CurrentUser('sub') userId: string,
    @Body() body: DeleteAccountDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.deleteAccount(userId, body.password);
    AuthCookies.clearRefreshToken(res);
  }

  private requestMeta(req: Request): RequestMeta {
    return {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    };
  }
}
