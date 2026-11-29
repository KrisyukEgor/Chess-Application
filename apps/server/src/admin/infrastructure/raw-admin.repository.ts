import { randomUUID } from 'node:crypto';

import type { AdminSettingsDto, AdminStatsDto, AdminUserDto, AuditLogDto } from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import type { AdminStatsPeriod, AdminUserFilter, IAdminRepository } from '@/admin/domain';
import { PrismaService } from '@/shared/infrastructure';

type UserRow = {
  id: string;
  username: string;
  role: string;
  blockedReason: string | null;
};

type CountRow = { count: number };

type GameRow = {
  id: string;
  whitePlayerId: string;
  blackPlayerId: string | null;
};

type AuditRow = {
  id: string;
  actorId: string;
  action: string;
  targetId: string | null;
  reason: string | null;
  createdAt: Date;
};

type SettingRow = { key: string; value: number };

@Injectable()
export class RawAdminRepository implements IAdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async listUsers(
    filter: AdminUserFilter,
  ): Promise<{ items: AdminUserDto[]; total: number }> {
    const conditions: Prisma.Sql[] = [];
    if (filter.query) {
      conditions.push(Prisma.sql`username_normalized LIKE ${`%${filter.query.toLowerCase()}%`}`);
    }
    if (filter.blocked !== undefined) {
      conditions.push(
        filter.blocked
          ? Prisma.sql`blocked_reason IS NOT NULL`
          : Prisma.sql`blocked_reason IS NULL`,
      );
    }
    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.sql``;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.$queryRaw<UserRow[]>(Prisma.sql`
        SELECT id, username, role, blocked_reason AS "blockedReason"
        FROM users
        ${where}
        ORDER BY username_normalized ASC
        LIMIT ${filter.limit} OFFSET ${(filter.page - 1) * filter.limit}
      `),
      this.prisma.$queryRaw<CountRow[]>(Prisma.sql`
        SELECT COUNT(*)::int AS count FROM users ${where}
      `),
    ]);

    return {
      items: rows.map((row) => this.toUser(row)),
      total: total[0]?.count ?? 0,
    };
  }

  public async findUser(id: string): Promise<AdminUserDto | null> {
    const rows = await this.prisma.$queryRaw<UserRow[]>`
      SELECT id, username, role, blocked_reason AS "blockedReason"
      FROM users
      WHERE id = ${id}
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toUser(row) : null;
  }

  public async setBlocked(id: string, reason: string | null, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE users SET blocked_reason = ${reason}, updated_at = ${at} WHERE id = ${id}
    `;
  }

  public async revokeSessions(id: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE sessions SET revoked_at = ${at}
      WHERE user_id = ${id} AND revoked_at IS NULL
    `;
  }

  public async finishActiveGames(id: string, at: Date): Promise<string[]> {
    const games = await this.prisma.$queryRaw<GameRow[]>`
      SELECT id, white_player_id AS "whitePlayerId", black_player_id AS "blackPlayerId"
      FROM games
      WHERE status = 'in_progress'
        AND (white_player_id = ${id} OR black_player_id = ${id})
    `;

    const opponents: string[] = [];
    for (const game of games) {
      const opponent = game.whitePlayerId === id ? game.blackPlayerId : game.whitePlayerId;
      if (opponent) opponents.push(opponent);
      await this.prisma.$executeRaw`
        UPDATE games
        SET status = 'finished', winner = ${opponent ?? null},
            reason = 'administrative', finished_at = ${at}
        WHERE id = ${game.id}
      `;
    }
    return opponents;
  }

  public async removeRooms(id: string): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM rooms
      WHERE creator_id = ${id} OR white_player_id = ${id} OR black_player_id = ${id}
    `;
  }

  public async removeFriendships(id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.$executeRaw`
        DELETE FROM friendships WHERE user_id = ${id} OR friend_id = ${id}
      `,
      this.prisma.$executeRaw`
        DELETE FROM friend_requests WHERE requester_id = ${id} OR addressee_id = ${id}
      `,
    ]);
  }

  public async writeAudit(
    actorId: string,
    action: string,
    targetId: string,
    reason: string,
  ): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO audit_logs (id, actor_id, action, target_id, reason)
      VALUES (${randomUUID()}, ${actorId}, ${action}, ${targetId}, ${reason})
    `;
  }

  public async listAudit(page: number, limit: number): Promise<AuditLogDto[]> {
    const rows = await this.prisma.$queryRaw<AuditRow[]>`
      SELECT id, actor_id AS "actorId", action, target_id AS "targetId", reason,
             created_at AS "createdAt"
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${(page - 1) * limit}
    `;
    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      action: row.action,
      targetId: row.targetId ?? undefined,
      reason: row.reason ?? undefined,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  public async getSettings(): Promise<AdminSettingsDto> {
    const rows = await this.prisma.$queryRaw<SettingRow[]>`
      SELECT key, value FROM system_settings
    `;
    const values: Record<string, number> = Object.fromEntries(
      rows.map((row) => [row.key, row.value]),
    );
    return {
      maxObservers: values.maxObservers ?? 20,
      roomTtlMinutes: values.roomTtlMinutes ?? 30,
      notificationRetentionDays: values.notificationRetentionDays ?? 30,
      mailDailyLimit: values.mailDailyLimit ?? 300,
    };
  }

  public async setSetting(key: keyof AdminSettingsDto, value: number): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO system_settings (key, value, updated_at)
      VALUES (${key}, ${value}, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `;
  }

  public async stats(period: AdminStatsPeriod): Promise<AdminStatsDto> {
    const { from, to } =
      'days' in period
        ? { from: new Date(Date.now() - period.days * 24 * 60 * 60 * 1000), to: new Date() }
        : period;

    const [registrations, games, blocked] = await this.prisma.$transaction([
      this.prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::int AS count FROM users
        WHERE created_at >= ${from} AND created_at <= ${to}
      `,
      this.prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::int AS count FROM games
        WHERE started_at >= ${from} AND started_at <= ${to}
      `,
      this.prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::int AS count FROM users WHERE blocked_reason IS NOT NULL
      `,
    ]);

    return {
      registrations: registrations[0]?.count ?? 0,
      games: games[0]?.count ?? 0,
      blocked: blocked[0]?.count ?? 0,
    };
  }

  private toUser(row: UserRow): AdminUserDto {
    return {
      id: row.id,
      username: row.username,
      role: row.role === 'admin' ? 'admin' : 'player',
      blockedReason: row.blockedReason ?? undefined,
      active: !row.blockedReason,
    };
  }
}
