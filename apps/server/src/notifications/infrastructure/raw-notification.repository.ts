import type { NotificationDto, NotificationType } from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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

const NOTIFICATION_COLUMNS = Prisma.sql`
  id,
  user_id AS "userId",
  type,
  title,
  body,
  key,
  read_at AS "readAt",
  created_at AS "createdAt"
`;

@Injectable()
export class RawNotificationRepository implements INotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async list(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: NotificationDto[]; total: number }> {
    const [rows, totals] = await this.prisma.$transaction([
      this.prisma.$queryRaw<Row[]>(Prisma.sql`
        SELECT ${NOTIFICATION_COLUMNS}
        FROM notifications
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `),
      this.prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
        SELECT COUNT(*)::int AS count
        FROM notifications
        WHERE user_id = ${userId}
      `),
    ]);
    return { items: rows.map((row) => this.toDto(row)), total: totals[0]?.count ?? 0 };
  }

  public async findById(id: string): Promise<NotificationRecord | null> {
    const rows = await this.prisma.$queryRaw<Row[]>(Prisma.sql`
      SELECT ${NOTIFICATION_COLUMNS}
      FROM notifications
      WHERE id = ${id}
      LIMIT 1
    `);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  public async unreadCount(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
      SELECT COUNT(*)::int AS count
      FROM notifications
      WHERE user_id = ${userId} AND read_at IS NULL
    `);
    return rows[0]?.count ?? 0;
  }

  public async create(record: NotificationRecord): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO notifications (user_id, type, title, body, key, created_at)
      VALUES (
        ${record.userId},
        ${record.type},
        ${record.title},
        ${record.body},
        ${record.key ?? null},
        ${record.createdAt}
      )
      ON CONFLICT (user_id, key) DO NOTHING
    `);
  }

  public async markRead(id: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE notifications SET read_at = ${at} WHERE id = ${id}
    `);
  }

  public async markAllRead(userId: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE notifications SET read_at = ${at}
      WHERE user_id = ${userId} AND read_at IS NULL
    `);
  }

  public async remove(id: string): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      DELETE FROM notifications WHERE id = ${id}
    `);
  }

  public async getSettings(userId: string): Promise<NotificationSettingsMap> {
    const rows = await this.prisma.$queryRaw<{ type: string; enabled: boolean }[]>(Prisma.sql`
      SELECT type, enabled FROM notification_settings WHERE user_id = ${userId}
    `);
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
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO notification_settings (user_id, type, enabled)
      VALUES (${userId}, ${type}, ${enabled})
      ON CONFLICT (user_id, type) DO UPDATE SET enabled = EXCLUDED.enabled
    `);
  }

  public async deleteOlderThan(before: Date): Promise<number> {
    return this.prisma.$executeRaw(Prisma.sql`
      DELETE FROM notifications WHERE created_at < ${before}
    `);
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
