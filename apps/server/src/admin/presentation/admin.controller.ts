import type {
  AdminSettingsDto as AdminSettingsResponse,
  AdminStatsDto,
  AdminUserDto,
  AuditLogDto,
} from '@chess/shared';
import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminService } from '@/admin/application';
import { CurrentUser, UseAuth } from '@/auth';

import {
  AdminPageQueryDto,
  AdminReasonDto,
  AdminSettingsDto,
  AdminStatsQueryDto,
  AdminUserQueryDto,
} from './dto';
import { AdminGuard } from './guards';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@UseAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  @ApiOperation({ summary: 'Список учётных записей' })
  public users(@Query() query: AdminUserQueryDto) {
    return this.admin.listUsers({
      page: query.page ?? 1,
      limit: 20,
      query: query.query,
      blocked: query.blocked === undefined ? undefined : query.blocked === 'true',
    });
  }

  @Post('users/:id/block')
  @ApiOperation({ summary: 'Заблокировать пользователя' })
  public block(
    @CurrentUser('sub') actorId: string,
    @Param('id') id: string,
    @Body() body: AdminReasonDto,
  ): Promise<AdminUserDto> {
    return this.admin.block(actorId, id, body.reason);
  }

  @Post('users/:id/unblock')
  @ApiOperation({ summary: 'Разблокировать пользователя' })
  public unblock(
    @CurrentUser('sub') actorId: string,
    @Param('id') id: string,
    @Body() body: AdminReasonDto,
  ): Promise<void> {
    return this.admin.unblock(actorId, id, body.reason);
  }

  @Post('users/:id/logout')
  @ApiOperation({ summary: 'Принудительно завершить сессии' })
  public logout(
    @CurrentUser('sub') actorId: string,
    @Param('id') id: string,
    @Body() body: AdminReasonDto,
  ): Promise<void> {
    return this.admin.logout(actorId, id, body.reason);
  }

  @Get('audit')
  @ApiOperation({ summary: 'Журнал аудита' })
  public audit(@Query() query: AdminPageQueryDto): Promise<AuditLogDto[]> {
    return this.admin.listAudit(query.page ?? 1, 20);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Системные настройки' })
  public settings(): Promise<AdminSettingsResponse> {
    return this.admin.getSettings();
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Изменить системные настройки' })
  public async updateSettings(@Body() body: AdminSettingsDto): Promise<AdminSettingsResponse> {
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) {
        await this.admin.setSetting(key as keyof AdminSettingsResponse, value);
      }
    }
    return this.admin.getSettings();
  }

  @Get('stats')
  @ApiOperation({ summary: 'Статистика регистраций и партий' })
  public stats(@Query() query: AdminStatsQueryDto): Promise<AdminStatsDto> {
    if (query.from && query.to) {
      return this.admin.stats({ from: new Date(query.from), to: new Date(query.to) });
    }
    return this.admin.stats({ days: query.days ?? 7 });
  }
}
