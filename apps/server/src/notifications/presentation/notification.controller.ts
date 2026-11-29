import type {
  NotificationDto,
  NotificationPageDto,
  NotificationSettingsDto,
} from '@chess/shared';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser, UseAuth } from '@/auth';
import { NotificationService } from '@/notifications/application';

import { NotificationQueryDto, NotificationSettingsInputDto } from './dto';

@ApiTags('notifications')
@ApiBearerAuth()
@UseAuth()
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'Список уведомлений, 20 на страницу' })
  public list(
    @CurrentUser('sub') userId: string,
    @Query() query: NotificationQueryDto,
  ): Promise<NotificationPageDto> {
    return this.notifications.list(userId, query.page ?? 1);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Число непрочитанных уведомлений' })
  public unread(@CurrentUser('sub') userId: string): Promise<{ count: number }> {
    return this.notifications.unreadCount(userId).then((count) => ({ count }));
  }

  @Get('settings')
  @ApiOperation({ summary: 'Настройки по типам' })
  public settings(@CurrentUser('sub') userId: string): Promise<NotificationSettingsDto> {
    return this.notifications.settings(userId);
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Изменить настройки' })
  public updateSettings(
    @CurrentUser('sub') userId: string,
    @Body() body: NotificationSettingsInputDto,
  ): Promise<void[]> {
    return this.notifications.updateSettings(userId, body);
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Отметить уведомление прочитанным' })
  public read(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<NotificationDto> {
    return this.notifications.read(userId, id);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Прочитать все уведомления' })
  public readAll(@CurrentUser('sub') userId: string): Promise<void> {
    return this.notifications.readAll(userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Удалить уведомление' })
  public remove(@CurrentUser('sub') userId: string, @Param('id') id: string): Promise<void> {
    return this.notifications.remove(userId, id);
  }
}
