import type { AdminSettingsDto, AdminStatsDto, AdminUserDto, AuditLogDto } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import type { AdminStatsPeriod, AdminUserFilter, IAdminRepository } from '@/admin/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaAdminRepository implements IAdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async listUsers(
    filter: AdminUserFilter,
  ): Promise<{ items: AdminUserDto[]; total: number }> {
    const where = {
      ...(filter.query
        ? { usernameNormalized: { contains: filter.query.toLowerCase() } }
        : {}),
      ...(filter.blocked === undefined ? {} : { blockedReason: filter.blocked ? { not: null } : null }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
        orderBy: { usernameNormalized: 'asc' },
        select: { id: true, username: true, role: true, blockedReason: true },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: rows.map((row) => this.toUser(row)),
      total,
    };
  }

  public async findUser(id: string): Promise<AdminUserDto | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true, blockedReason: true },
    });
    return row ? this.toUser(row) : null;
  }

  public async setBlocked(id: string, reason: string | null, at: Date): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { blockedReason: reason, updatedAt: at },
    });
  }

  public async revokeSessions(id: string, at: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: at },
    });
  }

  public async finishActiveGames(id: string, at: Date): Promise<string[]> {
    const games = await this.prisma.game.findMany({
      where: {
        status: 'in_progress',
        OR: [{ whitePlayerId: id }, { blackPlayerId: id }],
      },
      select: { id: true, whitePlayerId: true, blackPlayerId: true },
    });
    if (games.length === 0) return [];

    const opponents: string[] = [];
    for (const game of games) {
      const opponent = game.whitePlayerId === id ? game.blackPlayerId : game.whitePlayerId;
      if (opponent) opponents.push(opponent);
      await this.prisma.game.update({
        where: { id: game.id },
        data: {
          status: 'finished',
          winner: opponent ?? null,
          reason: 'administrative',
          finishedAt: at,
        },
      });
    }
    return opponents;
  }

  public async removeRooms(id: string): Promise<void> {
    await this.prisma.room.deleteMany({
      where: {
        OR: [{ creatorId: id }, { whitePlayerId: id }, { blackPlayerId: id }],
      },
    });
  }

  public async removeFriendships(id: string): Promise<void> {
    await this.prisma.friendship.deleteMany({
      where: { OR: [{ userId: id }, { friendId: id }] },
    });
    await this.prisma.friendRequest.deleteMany({
      where: { OR: [{ requesterId: id }, { addresseeId: id }] },
    });
  }

  public async writeAudit(
    actorId: string,
    action: string,
    targetId: string,
    reason: string,
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: { actorId, action, targetId, reason },
    });
  }

  public async listAudit(page: number, limit: number): Promise<AuditLogDto[]> {
    const rows = await this.prisma.auditLog.findMany({
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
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
    const rows = await this.prisma.systemSetting.findMany();
    const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    return {
      maxObservers: values.maxObservers ?? 20,
      roomTtlMinutes: values.roomTtlMinutes ?? 30,
      notificationRetentionDays: values.notificationRetentionDays ?? 30,
      mailDailyLimit: values.mailDailyLimit ?? 300,
    };
  }

  public async setSetting(key: keyof AdminSettingsDto, value: number): Promise<void> {
    await this.prisma.systemSetting.upsert({
      where: { key },
      create: { key, value },
      update: { value, updatedAt: new Date() },
    });
  }

  public async stats(period: AdminStatsPeriod): Promise<AdminStatsDto> {
    const { from, to } =
      'days' in period
        ? { from: new Date(Date.now() - period.days * 24 * 60 * 60 * 1000), to: new Date() }
        : period;
    const [registrations, games, blocked] = await this.prisma.$transaction([
      this.prisma.user.count({ where: { createdAt: { gte: from, lte: to } } }),
      this.prisma.game.count({ where: { startedAt: { gte: from, lte: to } } }),
      this.prisma.user.count({ where: { blockedReason: { not: null } } }),
    ]);
    return { registrations, games, blocked };
  }

  private toUser(row: {
    id: string;
    username: string;
    role: string;
    blockedReason: string | null;
  }): AdminUserDto {
    return {
      id: row.id,
      username: row.username,
      role: row.role === 'admin' ? 'admin' : 'player',
      blockedReason: row.blockedReason ?? undefined,
      active: !row.blockedReason,
    };
  }
}
