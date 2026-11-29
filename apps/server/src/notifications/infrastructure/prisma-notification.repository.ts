import type {
  NotificationDto,
  NotificationType,
} from '@chess/shared';
import { Injectable } from '@nestjs/common';

import { NOTIFICATION_TYPES } from '@/notifications/application';
import {
  INotificationRepository,
  NotificationRecord,
  NotificationSettingsMap,
} from '@/notifications/domain';
import { PrismaService } from '@/shared/infrastructure';

type Row = {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  key: string | null;
  readAt: Date | null;
  createdAt: Date;
};

@Injectable()
export class PrismaNotificationRepository implements INotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async list(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: NotificationDto[]; total: number }> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);
    return { items: rows.map((row) => this.toDto(row)), total };
  }

  public async findById(id: string): Promise<NotificationRecord | null> {
    const row = await this.prisma.notification.findUnique({ where: { id } });
    return row ? this.toRecord(row) : null;
  }

  public unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  public async create(record: NotificationRecord): Promise<void> {
    const data = {
      userId: record.userId,
      type: record.type,
      title: record.title,
      body: record.body,
      key: record.key,
      createdAt: record.createdAt,
    };
    if (record.key) {
      await this.prisma.notification.upsert({
        where: {
          userId_key: { userId: record.userId, key: record.key },
        },
        create: data,
        update: {},
      });
    } else {
      await this.prisma.notification.create({ data });
    }
  }

  public async markRead(id: string, at: Date): Promise<void> {
    await this.prisma.notification.update({ where: { id }, data: { readAt: at } });
  }

  public async markAllRead(userId: string, at: Date): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: at },
    });
  }

  public async remove(id: string): Promise<void> {
    await this.prisma.notification.delete({ where: { id } });
  }

  public async getSettings(userId: string): Promise<NotificationSettingsMap> {
    const rows = await this.prisma.notificationSetting.findMany({ where: { userId } });
    const values = Object.fromEntries(rows.map((row) => [row.type, row.enabled]));
    return Object.fromEntries(
      NOTIFICATION_TYPES.map((type) => [type, values[type] ?? true]),
    ) as NotificationSettingsMap;
  }

  public async setSetting(
    userId: string,
    type: NotificationType,
    enabled: boolean,
  ): Promise<void> {
    await this.prisma.notificationSetting.upsert({
      where: { userId_type: { userId, type } },
      create: { userId, type, enabled },
      update: { enabled },
    });
  }

  public async deleteOlderThan(before: Date): Promise<number> {
    const result = await this.prisma.notification.deleteMany({
      where: { createdAt: { lt: before } },
    });
    return result.count;
  }

  private toDto(row: Row): NotificationDto {
    return {
      id: row.id,
      type: row.type as NotificationType,
      title: row.title,
      body: row.body,
      read: Boolean(row.readAt),
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toRecord(row: Row): NotificationRecord {
    return {
      id: row.id,
      userId: row.userId,
      type: row.type as NotificationType,
      title: row.title,
      body: row.body,
      key: row.key ?? undefined,
      readAt: row.readAt ?? undefined,
      createdAt: row.createdAt,
    };
  }
}
