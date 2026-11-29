import { randomUUID } from 'node:crypto';

import type {
  NotificationDto,
  NotificationPageDto,
  NotificationSettingsDto,
  NotificationType,
} from '@chess/shared';
import { ForbiddenException, Inject, Injectable, Optional } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { INotificationRepository, NotificationRecord } from '@/notifications/domain';
import {
  ISettingsProvider,
  SETTINGS_PROVIDER,
} from '@/shared/application';

import { NOTIFICATION_REPOSITORY } from './constants';

export const NOTIFICATION_TYPES: NotificationType[] = [
  'friend_request',
  'friend_accept',
  'game_start',
  'draw',
  'takeback',
  'rematch',
  'admin',
];

@Injectable()
export class NotificationService {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repository: INotificationRepository,
    @Optional() @Inject(SETTINGS_PROVIDER) private readonly settingsProvider?: ISettingsProvider,
  ) {}

  public async list(userId: string, page: number): Promise<NotificationPageDto> {
    return this.repository.list(userId, page, 20);
  }

  public unreadCount(userId: string): Promise<number> {
    return this.repository.unreadCount(userId);
  }

  public async notify(
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    key?: string,
  ): Promise<void> {
    const settings = await this.repository.getSettings(userId);
    if (settings[type] === false) return;

    const record: NotificationRecord = {
      id: randomUUID(),
      userId,
      type,
      title,
      body,
      ...(key ? { key } : {}),
      createdAt: new Date(),
    };
    await this.repository.create(record);
  }

  public async read(userId: string, id: string): Promise<NotificationDto> {
    const record = await this.owned(userId, id);
    const readAt = record.readAt ?? new Date();
    if (!record.readAt) await this.repository.markRead(id, readAt);
    return {
      id: record.id,
      type: record.type,
      title: record.title,
      body: record.body,
      read: true,
      createdAt: record.createdAt.toISOString(),
    };
  }

  public readAll(userId: string): Promise<void> {
    return this.repository.markAllRead(userId, new Date());
  }

  public async remove(userId: string, id: string): Promise<void> {
    await this.owned(userId, id);
    await this.repository.remove(id);
  }

  public async settings(userId: string): Promise<NotificationSettingsDto> {
    return this.repository.getSettings(userId);
  }

  public updateSettings(userId: string, updates: Partial<NotificationSettingsDto>): Promise<void[]> {
    return Promise.all(
      Object.entries(updates).map(([type, enabled]) =>
        this.repository.setSetting(userId, type as NotificationType, enabled),
      ),
    );
  }

  @Cron('0 3 * * *')
  public async cleanup(): Promise<number> {
    const days = this.settingsProvider
      ? await this.settingsProvider.get('notificationRetentionDays')
      : 30;
    return this.repository.deleteOlderThan(new Date(Date.now() - days * 24 * 60 * 60 * 1000));
  }

  private async owned(userId: string, id: string): Promise<NotificationRecord> {
    const record = await this.repository.findById(id);
    if (!record || record.userId !== userId) {
      throw new ForbiddenException('Notification not found');
    }
    return record;
  }
}
